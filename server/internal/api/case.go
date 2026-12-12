package api

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
	_ "time/tzdata" // the image has no zoneinfo; zone names are checked against Go's own copy
	"unicode/utf8"
)

// The case document the page shares, mirrored from core/src/share.ts
// (checkShared). It holds the jobs written as a crontab with redacted
// commands, a title and a time zone. Whoever opens the link runs the analysis
// again. The server checks shape and limits, refuses text that still carries
// an obvious credential, and stores the re-encoded struct, so a stored
// document holds only these fields.

const (
	maxTitle = 120
	maxText  = 20_000
	maxLines = 1_200
	maxZone  = 64
)

// secretLeft matches password=, token: and the like not followed by <redacted>.
// Go's regexp has no lookahead, so the value is checked separately.
var secretLeft = regexp.MustCompile(`(?i)\b(?:password|passwd|secret|token|api[_-]?key)\s*[=:]\s*(\S+)`)

type Case struct {
	V     int    `json:"v"`
	Title string `json:"title"`
	TZ    string `json:"tz"`
	Text  string `json:"text"`
}

var errBadCase = errors.New("bad case")

func bad(format string, a ...any) error {
	return fmt.Errorf("%w: %s", errBadCase, fmt.Sprintf(format, a...))
}

// length counts UTF-16 code units, as JavaScript's String.length does, so the
// limits here match the page's.
func length(s string) int {
	n := 0
	for _, r := range s {
		if r > 0xffff {
			n += 2
		} else {
			n++
		}
	}
	return n
}

func printable(s string, max int) bool {
	if !utf8.ValidString(s) || length(s) > max {
		return false
	}
	for _, r := range s {
		if r < 0x20 && r != '\t' {
			return false
		}
	}
	return true
}

// decodeCase parses and checks a request body, returning the canonical
// encoding to store.
func decodeCase(body []byte) ([]byte, error) {
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.DisallowUnknownFields()
	var c Case
	if err := dec.Decode(&c); err != nil {
		return nil, bad("not a Tock case")
	}
	if dec.More() {
		return nil, bad("trailing data after the case")
	}
	if err := c.check(); err != nil {
		return nil, err
	}
	return json.Marshal(c)
}

func (c *Case) check() error {
	if c.V != 1 {
		return bad("unknown case version")
	}
	if !printable(c.Title, maxTitle) {
		return bad("the title is too long or has control characters")
	}
	// LoadLocation refuses "..", absolute paths and unknown names.
	if c.TZ == "" || len(c.TZ) > maxZone || c.TZ == "Local" {
		return bad("unknown time zone")
	}
	if _, err := time.LoadLocation(c.TZ); err != nil {
		return bad("unknown time zone")
	}
	if !utf8.ValidString(c.Text) || length(c.Text) > maxText {
		return bad("the schedules are too long")
	}
	lines := strings.Split(c.Text, "\n")
	if len(lines) > maxLines {
		return bad("too many lines")
	}
	for _, line := range lines {
		if !printable(line, maxText) {
			return bad("the schedules have control characters")
		}
		for _, m := range secretLeft.FindAllStringSubmatch(line, -1) {
			if !strings.HasPrefix(strings.Trim(m[1], `"'`), "<redacted>") {
				return bad("a credential is not redacted")
			}
		}
	}
	return nil
}
