package web

import (
	"errors"
	"mime"
	"net/http"
	"regexp"
	"strconv"
	"unicode/utf8"
)

var amountPattern = regexp.MustCompile(`^([0-9]{1,9})(?:\.([0-9]{1,2}))?$`)

type transferForm struct {
	recipientID string
	amount      int64
	requestID   string
}

func decodeTransfer(w http.ResponseWriter, r *http.Request) (transferForm, *apiError) {
	mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || mediaType != "application/x-www-form-urlencoded" {
		return transferForm{}, &apiError{http.StatusUnsupportedMediaType, "unsupported_media_type", "Use application/x-www-form-urlencoded."}
	}
	if r.ContentLength < 1 || r.ContentLength > maxFormBytes {
		return transferForm{}, &apiError{http.StatusRequestEntityTooLarge, "invalid_length", "The transfer form size is invalid."}
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxFormBytes)
	if err := r.ParseForm(); err != nil {
		return transferForm{}, &apiError{http.StatusBadRequest, "invalid_form", "The transfer form is invalid."}
	}
	recipientID, formErr := oneValue(r.PostForm, "recipient_id", true)
	if formErr != nil {
		return transferForm{}, formErr
	}
	amountText, formErr := oneValue(r.PostForm, "amount", true)
	if formErr != nil {
		return transferForm{}, formErr
	}
	amount, parseErr := parseCents(amountText)
	if parseErr != nil || amount < 1 {
		return transferForm{}, &apiError{http.StatusUnprocessableEntity, "invalid_amount", "Amount format is invalid."}
	}
	requestID, formErr := oneValue(r.PostForm, "request_id", false)
	if formErr != nil {
		return transferForm{}, formErr
	}
	note, formErr := oneValue(r.PostForm, "note", false)
	if formErr != nil {
		return transferForm{}, formErr
	}
	if !utf8.ValidString(note) || utf8.RuneCountInString(note) > 80 {
		return transferForm{}, &apiError{http.StatusUnprocessableEntity, "invalid_note", "The note is too long."}
	}
	return transferForm{recipientID: recipientID, amount: amount, requestID: requestID}, nil
}

func parseCents(value string) (int64, error) {
	match := amountPattern.FindStringSubmatch(value)
	if match == nil {
		return 0, errors.New("invalid amount")
	}
	whole, err := strconv.ParseInt(match[1], 10, 64)
	if err != nil {
		return 0, err
	}
	fraction := match[2]
	if len(fraction) == 0 {
		fraction = "00"
	} else if len(fraction) == 1 {
		fraction += "0"
	}
	cents, err := strconv.ParseInt(fraction, 10, 64)
	if err != nil {
		return 0, err
	}
	return whole*100 + cents, nil
}
