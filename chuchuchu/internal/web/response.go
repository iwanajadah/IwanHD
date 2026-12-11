package web

import (
	"mime"
	"net/http"
	"unicode/utf8"

	"thirtyk/internal/records"
)

const maxResponseRunes = 12_000

func (s *Server) handleReviewResponse(w http.ResponseWriter, r *http.Request) {
	wallet := requestWallet(r)
	review, exists := wallet.Review(r.PathValue("reviewID"))
	if !exists {
		writeAPIError(w, apiError{http.StatusNotFound, "review_not_found", "Review not found."})
		return
	}
	topic, message, formErr := decodeResponse(w, r)
	if formErr != nil {
		writeAPIError(w, *formErr)
		return
	}
	if topic != review.Topic {
		writeAPIError(w, apiError{http.StatusNotFound, "review_not_found", "Review not found."})
		return
	}
	content := records.NormalizeResponse(message)
	if err := s.services.Records.ReplaceResponse(wallet.ID(), review.ID, content); err != nil {
		writeAPIError(w, apiError{http.StatusInternalServerError, "response_failed", "The review response could not be saved."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"status":    "saved",
		"review_id": review.ID,
		"size":      len(content),
	})
}

func decodeResponse(w http.ResponseWriter, r *http.Request) (string, string, *apiError) {
	mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || mediaType != "application/x-www-form-urlencoded" {
		return "", "", &apiError{http.StatusUnsupportedMediaType, "unsupported_media_type", "Use application/x-www-form-urlencoded."}
	}
	if r.ContentLength < 1 || r.ContentLength > maxFormBytes {
		return "", "", &apiError{http.StatusRequestEntityTooLarge, "invalid_length", "The response form size is invalid."}
	}
	r.Body = http.MaxBytesReader(w, r.Body, maxFormBytes)
	if err := r.ParseForm(); err != nil {
		return "", "", &apiError{http.StatusBadRequest, "invalid_form", "The response form is invalid."}
	}
	topic, formErr := oneValue(r.PostForm, "topic", true)
	if formErr != nil {
		return "", "", formErr
	}
	message, formErr := oneValue(r.PostForm, "message", true)
	if formErr != nil {
		return "", "", formErr
	}
	if !utf8.ValidString(message) || utf8.RuneCountInString(message) > maxResponseRunes {
		return "", "", &apiError{http.StatusUnprocessableEntity, "invalid_response", "The response is too long."}
	}
	return topic, message, nil
}
