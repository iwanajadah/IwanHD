package main

import (
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"thirtyk/internal/web"
)

func main() {
	if len(os.Args) == 2 && os.Args[1] == "--healthcheck" {
		if err := healthcheck(); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	workingDirectory, err := os.Getwd()
	if err != nil {
		return err
	}
	runtimeValue, err := loadRuntimeValue(workingDirectory)
	if err != nil {
		return err
	}
	port, err := configuredPort()
	if err != nil {
		return err
	}
	staticRoot := environmentOr("STATIC_ROOT", filepath.Join(workingDirectory, "app"))
	dataRoot := environmentOr("DATA_DIR", filepath.Join(os.TempDir(), "thirtyk-data"))
	browserPath := environmentOr("BROWSER_PATH", "/usr/bin/chromium")
	extensionRoot := environmentOr("BROWSER_ROOT", filepath.Join(workingDirectory, "browser"))
	service, err := web.New(staticRoot, dataRoot, runtimeValue, browserPath, extensionRoot, port)
	if err != nil {
		return fmt.Errorf("initialize service: %w", err)
	}
	server := &http.Server{
		Addr:              fmt.Sprintf("0.0.0.0:%d", port),
		Handler:           service.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       12 * time.Second,
		WriteTimeout:      12 * time.Second,
		IdleTimeout:       30 * time.Second,
	}
	fmt.Printf("thirtyk listening on %s\n", server.Addr)
	return server.ListenAndServe()
}

func loadRuntimeValue(base string) (string, error) {
	value := os.Getenv("RUNTIME_VALUE")
	if value == "" {
		body, err := os.ReadFile(filepath.Join(base, ".runtime"))
		if err != nil {
			return "", errors.New("runtime value is unavailable")
		}
		value = string(body)
	}
	value = strings.TrimSpace(value)
	if value == "" {
		return "", errors.New("runtime value is empty")
	}
	return value, nil
}

func configuredPort() (int, error) {
	value := environmentOr("PORT", "8080")
	port, err := strconv.Atoi(value)
	if err != nil || port < 1 || port > 65_535 {
		return 0, errors.New("PORT must be between 1 and 65535")
	}
	return port, nil
}

func healthcheck() error {
	port, err := configuredPort()
	if err != nil {
		return err
	}
	client := &http.Client{Timeout: time.Second}
	response, err := client.Get(fmt.Sprintf("http://127.0.0.1:%d/healthz", port))
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("health endpoint returned %s", response.Status)
	}
	return nil
}

func environmentOr(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}
