package web

import (
	"encoding/json"
	"fmt"
	"net/http"

	"thirtyk/internal/account"
	"thirtyk/internal/platform"
)

const (
	sessionCookie = "thirtyk_session"
	maxFormBytes  = 16_384
)

var recipients = map[string]string{
	"peri": "Peri L.",
	"mina": "Mina R.",
	"kai":  "Kai N.",
}

type Server struct {
	staticRoot string
	services   platform.Services
}

type apiError struct {
	status int
	code   string
	detail string
}

func New(staticRoot, dataRoot, notice, browserPath, extensionDir string, port int) (*Server, error) {
	services, err := platform.New(dataRoot, notice, browserPath, extensionDir, port)
	if err != nil {
		return nil, err
	}
	return &Server{
		staticRoot: staticRoot,
		services:   services,
	}, nil
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeText(w, http.StatusOK, "ok\n")
	})
	mux.Handle("GET /api/wallet", s.withWallet(http.HandlerFunc(s.handleWallet)))
	mux.Handle("POST /api/session/reset", s.withWallet(http.HandlerFunc(s.handleReset)))
	mux.Handle("POST /api/transfers", s.withWallet(http.HandlerFunc(s.handleTransfer)))
	mux.Handle("GET /api/reviews/{reviewID}/files", s.withWallet(http.HandlerFunc(s.handleReviewFile)))
	mux.Handle("PUT /api/reviews/{reviewID}/response", s.withWallet(http.HandlerFunc(s.handleReviewResponse)))
	mux.Handle("POST /api/reviews/{reviewID}/submit", s.withWallet(http.HandlerFunc(s.handleReviewSubmit)))
	mux.Handle("GET /api/activity/{topic}", s.withWallet(http.HandlerFunc(s.handleActivity)))
	mux.HandleFunc("GET /internal/seed/{ticket}", s.handleBrowserSeed)
	mux.HandleFunc("GET /internal/login", s.handleBrowserLogin)
	mux.HandleFunc("GET /internal/hold", s.handleBrowserHold)
	mux.HandleFunc("GET /internal/visit/{ticket}", s.handleBrowserVisit)
	mux.HandleFunc("POST /internal/confirm/{ticket}", s.handleBrowserConfirm)
	mux.HandleFunc("/", s.handleStatic)
	return s.responseHeaders(mux)
}

func (s *Server) handleWallet(w http.ResponseWriter, r *http.Request) {
	wallet := requestWallet(r)
	balance, pending, entries, reviewRecord := wallet.View()
	transfers := make([]map[string]any, 0, len(entries))
	for index := len(entries) - 1; index >= 0; index-- {
		entry := entries[index]
		transfers = append(transfers, map[string]any{
			"id":           entry.ID,
			"recipient":    entry.Recipient,
			"amount_cents": entry.AmountCents,
			"request_id":   nullableString(entry.RequestID),
		})
	}
	var review any
	if reviewRecord != nil {
		review = map[string]any{
			"id":    reviewRecord.ID,
			"state": "open",
		}
	}
	state := "paid"
	if pending {
		state = "pending"
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"account": map[string]any{
			"owner":    "Ari Santos",
			"currency": "USD",
			"suffix":   "4821",
		},
		"balance_cents": balance,
		"pending_request": map[string]any{
			"state":        state,
			"request_id":   account.RequestID,
			"recipient_id": "peri",
			"recipient":    recipients["peri"],
			"amount_cents": account.RequestAmountCents,
		},
		"transfers": transfers,
		"review":    review,
	})
}

func (s *Server) handleReset(w http.ResponseWriter, r *http.Request) {
	wallet := requestWallet(r)
	_, _, _, review := wallet.View()
	replacement, err := s.services.Accounts.Reset(wallet)
	if err != nil {
		writeAPIError(w, apiError{http.StatusInternalServerError, "reset_failed", "A fresh wallet could not be created."})
		return
	}
	if review != nil {
		s.services.Reviewer.Remove(review.Topic)
	}
	setSessionCookie(w, replacement.ID())
	writeJSON(w, http.StatusOK, map[string]any{
		"status": "reset",
		"wallet": "/api/wallet",
		"detail": "A fresh wallet session is ready.",
	})
}

func setSessionCookie(w http.ResponseWriter, value string) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookie,
		Value:    value,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
	})
}

func nullableString(value string) any {
	if value == "" {
		return nil
	}
	return value
}

func writeAPIError(w http.ResponseWriter, err apiError) {
	writeJSON(w, err.status, map[string]any{"error": err.code, "detail": err.detail})
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	body, err := json.Marshal(value)
	if err != nil {
		http.Error(w, "response encoding failed", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_, _ = w.Write(body)
}

func writeText(w http.ResponseWriter, status int, value string) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_, _ = w.Write([]byte(value))
}

func (s *Server) responseHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		next.ServeHTTP(w, r)
	})
}

func oneValue(values map[string][]string, name string, required bool) (string, *apiError) {
	items, exists := values[name]
	if !exists {
		if required {
			return "", &apiError{http.StatusBadRequest, "invalid_form", fmt.Sprintf("Field %s is required once.", name)}
		}
		return "", nil
	}
	if len(items) != 1 || (required && items[0] == "") {
		return "", &apiError{http.StatusBadRequest, "invalid_form", fmt.Sprintf("Field %s must appear once.", name)}
	}
	return items[0], nil
}
