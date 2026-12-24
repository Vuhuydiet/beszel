package agent

import (
	"io"
	"math"
	"os"
	"strconv"
	"strings"
	"time"
)

// readCpuPower reads a recent watts sample from a configured external collector.
func readCpuPower(path string) *float64 {
	if path == "" {
		return nil
	}
	file, err := os.Open(path)
	if err != nil {
		return nil
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil || !info.Mode().IsRegular() || info.Size() > 32 {
		return nil
	}
	if age := time.Since(info.ModTime()); age < 0 || age > 35*time.Second {
		return nil
	}
	sample, err := io.ReadAll(io.LimitReader(file, 33))
	if err != nil || len(sample) > 32 {
		return nil
	}
	watts, err := strconv.ParseFloat(strings.TrimSpace(string(sample)), 64)
	if err != nil || watts < 0 || math.IsNaN(watts) || math.IsInf(watts, 0) {
		return nil
	}
	return &watts
}
