package web

import (
	"context"
	"net/http"

	"thirtyk/internal/account"
)

type walletKey struct{}

func (s *Server) withWallet(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		candidate := ""
		if cookie, err := r.Cookie(sessionCookie); err == nil {
			candidate = cookie.Value
		}
		wallet, created, err := s.services.Accounts.Open(candidate)
		if err != nil {
			writeAPIError(w, apiError{http.StatusInternalServerError, "session_failed", "Wallet session unavailable."})
			return
		}
		if created {
			setSessionCookie(w, wallet.ID())
		}
		ctx := context.WithValue(r.Context(), walletKey{}, wallet)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func requestWallet(r *http.Request) *account.Wallet {
	return r.Context().Value(walletKey{}).(*account.Wallet)
}
