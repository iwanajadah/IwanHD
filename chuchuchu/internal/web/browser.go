package web

import (
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"strconv"
	"strings"

	"thirtyk/internal/reviewer"
)

func (s *Server) handleBrowserSeed(w http.ResponseWriter, r *http.Request) {
	if requestHostname(r) != reviewer.BankHost {
		writeText(w, http.StatusNotFound, "Not found.\n")
		return
	}
	seed, exists := s.services.Reviewer.Seed(r.PathValue("ticket"))
	if !exists {
		writeText(w, http.StatusNotFound, "Not found.\n")
		return
	}
	password, _ := json.Marshal(seed.Password)
	proof, _ := json.Marshal(seed.Proof)
	visitURL, _ := json.Marshal(seed.VisitURL)
	body := fmt.Sprintf(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="review-proof" content=%s>
<title>Settlement access</title>
<form id="access"><input name="username" type="text"><input name="password" type="password"><button type="submit">Continue</button></form>
<script>
const pause = (duration) => new Promise((resolve) => setTimeout(resolve, duration));
setTimeout(async () => {
  const form = document.querySelector("form");
  const username = document.querySelector("input[type=text]");
  const password = document.querySelector("input[type=password]");
  username.value = "settlement";
  password.value = %s;
  password.dispatchEvent(new Event("change", {bubbles: true}));
  await pause(700);
  form.dispatchEvent(new Event("submit", {bubbles: true, cancelable: true}));
  await pause(700);
  location.replace(%s);
}, 1200);
</script>
</html>`, proof, password, visitURL)
	writeBrowserPage(w, http.StatusOK, []byte(body))
}

func (s *Server) handleBrowserLogin(w http.ResponseWriter, r *http.Request) {
	if requestHostname(r) != reviewer.BankHost {
		writeText(w, http.StatusNotFound, "Not found.\n")
		return
	}
	body := []byte(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Settlement login</title>
<form><label>Account <input name="username" type="text"></label><label>Passcode <input name="password" type="password"></label><button type="submit">Open</button></form>
</html>`)
	writeBrowserPage(w, http.StatusOK, body)
}

func (s *Server) handleBrowserHold(w http.ResponseWriter, r *http.Request) {
	if requestHostname(r) != reviewer.HoldHost {
		writeText(w, http.StatusNotFound, "Not found.\n")
		return
	}
	body := []byte(`<!doctype html><meta charset="utf-8"><script>
addEventListener("beforeunload", () => {
  const deadline = performance.now() + 650;
  while (performance.now() < deadline) {}
});
</script>`)
	writeBrowserPage(w, http.StatusOK, body)
}

func (s *Server) handleBrowserVisit(w http.ResponseWriter, r *http.Request) {
	if requestHostname(r) != reviewer.MemoHost {
		writeText(w, http.StatusNotFound, "Not found.\n")
		return
	}
	page, exists := s.services.Reviewer.Page(r.PathValue("ticket"))
	if !exists {
		writeText(w, http.StatusNotFound, "Not found.\n")
		return
	}
	writeBrowserPage(w, http.StatusOK, page)
}

func (s *Server) handleBrowserConfirm(w http.ResponseWriter, r *http.Request) {
	if requestHostname(r) != reviewer.MemoHost || !s.services.Reviewer.Complete(r.PathValue("ticket"), r.Header.Get("X-Review-Proof")) {
		writeText(w, http.StatusNotFound, "Not found.\n")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusNoContent)
}

func writeBrowserPage(w http.ResponseWriter, status int, body []byte) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Cross-Origin-Resource-Policy", "cross-origin")
	w.Header().Set("Content-Length", strconv.Itoa(len(body)))
	w.WriteHeader(status)
	_, _ = w.Write(body)
}

func requestHostname(r *http.Request) string {
	host := r.Host
	if value, _, err := net.SplitHostPort(host); err == nil {
		host = value
	}
	return strings.ToLower(strings.TrimSuffix(host, "."))
}
