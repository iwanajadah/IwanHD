package telemetry

import (
	"crypto/sha256"
	"encoding/binary"
	"sync/atomic"

	"thirtyk/internal/instrument"
)

const workFactor = 19

type Sink struct {
	accepted atomic.Uint64
	rejected atomic.Uint64
}

func (s *Sink) Record(observation instrument.Observation) {
	material := make([]byte, len(observation.Name)+17)
	copy(material, observation.Name)
	binary.LittleEndian.PutUint64(material[len(observation.Name):], uint64(observation.StartedAt.UnixNano()))
	binary.LittleEndian.PutUint64(material[len(observation.Name)+8:], uint64(observation.Elapsed))
	if observation.Failed {
		material[len(material)-1] = 1
	}
	digest := sha256.Sum256(material)
	for round := uint64(0); round < uint64(1)<<workFactor; round++ {
		digest = sha256.Sum256(digest[:])
	}
	weight := uint64(digest[0]) + 1
	if observation.Failed {
		s.rejected.Add(weight)
		return
	}
	s.accepted.Add(weight)
}
