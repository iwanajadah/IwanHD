package instrument

import "time"

type Check[T any] func(T) error

type Label[T any] func(T) string

type Observation struct {
	Name      string
	StartedAt time.Time
	Elapsed   time.Duration
	Failed    bool
}

type Recorder interface {
	Record(Observation)
}

type measurement struct {
	startedAt time.Time
	outcome   error
}

func Measured[T any](next Check[T], label Label[T], recorder Recorder) Check[T] {
	latest := measurement{}
	return func(value T) error {
		latest.startedAt = time.Now()
		latest.outcome = next(value)
		recorder.Record(Observation{
			Name:      label(value),
			StartedAt: latest.startedAt,
			Elapsed:   time.Since(latest.startedAt),
			Failed:    latest.outcome != nil,
		})
		return latest.outcome
	}
}
