package web

import (
	"errors"
	"net/http"

	"thirtyk/internal/account"
)

func (s *Server) handleTransfer(w http.ResponseWriter, r *http.Request) {
	wallet := requestWallet(r)
	form, formErr := decodeTransfer(w, r)
	if formErr != nil {
		writeAPIError(w, *formErr)
		return
	}
	recipient, exists := recipients[form.recipientID]
	if !exists {
		writeAPIError(w, apiError{http.StatusUnprocessableEntity, "unknown_recipient", "Unknown recipient."})
		return
	}
	if form.requestID != "" {
		if form.requestID != account.RequestID || form.recipientID != "peri" || form.amount != account.RequestAmountCents {
			writeAPIError(w, apiError{http.StatusUnprocessableEntity, "request_mismatch", "The transfer does not match the pending request."})
			return
		}
		if !wallet.RequestOpen() {
			writeAPIError(w, apiError{http.StatusConflict, "request_closed", "The request has already been paid."})
			return
		}
	}
	posting, prepareErr := wallet.Prepare(form.recipientID, recipient, form.amount, form.requestID)
	if errors.Is(prepareErr, account.ErrInsufficientFunds) {
		writeAPIError(w, apiError{http.StatusConflict, "insufficient_funds", "Insufficient available balance."})
		return
	}
	if prepareErr != nil {
		writeAPIError(w, apiError{http.StatusInternalServerError, "posting_failed", "The transfer could not be recorded."})
		return
	}
	entry, reviewRecord, balance, commitErr := posting.Commit()
	if commitErr != nil {
		writeAPIError(w, apiError{http.StatusInternalServerError, "posting_failed", "The transfer could not be recorded."})
		return
	}
	var review any
	if reviewRecord != nil {
		review = map[string]any{"id": reviewRecord.ID, "state": "open"}
	}
	writeJSON(w, http.StatusCreated, map[string]any{
		"status": "accepted",
		"transfer": map[string]any{
			"id":           entry.ID,
			"recipient":    entry.Recipient,
			"amount_cents": entry.AmountCents,
			"request_id":   nullableString(entry.RequestID),
		},
		"balance_cents": balance,
		"review":        review,
	})
}
