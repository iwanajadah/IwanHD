package platform

import (
	"thirtyk/internal/account"
	"thirtyk/internal/activity"
	"thirtyk/internal/cases"
	"thirtyk/internal/records"
	"thirtyk/internal/reviewer"
	"thirtyk/internal/telemetry"
)

type Services struct {
	Accounts *account.Store
	Records  *records.Store
	Reviewer *reviewer.Manager
	Activity *activity.Feed
}

func New(dataRoot, notice, browserPath, extensionDir string, port int) (Services, error) {
	sink := &telemetry.Sink{}
	recordStore, err := records.New(dataRoot, sink)
	if err != nil {
		return Services{}, err
	}
	policy := standardDeliveryPolicy()
	reviewerService, err := reviewer.New(reviewer.Config{
		BrowserPath:  browserPath,
		ExtensionDir: extensionDir,
		Port:         port,
		Timeout:      policy.visitLimit,
		QueueLimit:   policy.queueLimit,
	}, notice)
	if err != nil {
		return Services{}, err
	}
	activityService := activity.New(reviewerService)
	return Services{
		Accounts: account.New(cases.New(recordStore)),
		Records:  recordStore,
		Reviewer: reviewerService,
		Activity: activityService,
	}, nil
}
