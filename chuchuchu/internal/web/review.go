package web

import (
	"errors"
	"net/http"

	"thirtyk/internal/records"
	"thirtyk/internal/reviewer"
)

func (s *Server) handleReviewFile(w http.ResponseWriter, r *http.Request) {
	wallet := requestWallet(r)
	reviewID := r.PathValue("reviewID")
	if _, exists := wallet.Review(reviewID); !exists {
		writeAPIError(w, apiError{http.StatusNotFound, "review_not_found", "Review not found."})
		return
	}
	name := r.URL.Query().Get("name")
	content, err := s.services.Records.Read(wallet.ID(), reviewID, name)
	if errors.Is(err, records.ErrDenied) {
		writeAPIError(w, apiError{http.StatusBadRequest, "file_denied", "The requested file name is not allowed."})
		return
	}
	if err != nil {
		writeAPIError(w, apiError{http.StatusNotFound, "file_not_found", "File not found."})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"review_id": reviewID,
		"name":      name,
		"content":   string(content),
	})
}

func (s *Server) handleReviewSubmit(w http.ResponseWriter, r *http.Request) {
	wallet := requestWallet(r)
	review, exists := wallet.Review(r.PathValue("reviewID"))
	if !exists {
		writeAPIError(w, apiError{http.StatusNotFound, "review_not_found", "Review not found."})
		return
	}
	response, err := s.services.Records.Response(wallet.ID(), review.ID)
	if err != nil {
		writeAPIError(w, apiError{http.StatusInternalServerError, "response_failed", "The review response is unavailable."})
		return
	}
	if !records.ResponseComplete(response, review.Topic) {
		writeAPIError(w, apiError{http.StatusConflict, "review_incomplete", "The review is not ready for submission."})
		return
	}
	if err := s.services.Reviewer.Submit(*review, response); errors.Is(err, reviewer.ErrInvalidPage) {
		writeAPIError(w, apiError{http.StatusConflict, "review_incomplete", "The review packet is not ready for delivery."})
		return
	} else if errors.Is(err, reviewer.ErrBusy) {
		writeAPIError(w, apiError{http.StatusServiceUnavailable, "submit_busy", "The review queue is full."})
		return
	} else if err != nil {
		writeAPIError(w, apiError{http.StatusServiceUnavailable, "submit_failed", "The review could not enter settlement."})
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]any{
		"status":    "accepted",
		"review_id": review.ID,
	})
}

func (s *Server) handleActivity(w http.ResponseWriter, r *http.Request) {
	wallet := requestWallet(r)
	topic := r.PathValue("topic")
	review, exists := wallet.Topic(topic)
	if !exists {
		writeAPIError(w, apiError{http.StatusNotFound, "activity_not_found", "Activity feed not found."})
		return
	}
	packet := s.services.Activity.Next(*review)
	writeJSON(w, http.StatusOK, packet)
}
