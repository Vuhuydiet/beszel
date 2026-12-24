package agent

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/stretchr/testify/require"
)

func TestReadCpuPower(t *testing.T) {
	path := filepath.Join(t.TempDir(), "watts")
	require.Nil(t, readCpuPower(""))
	require.Nil(t, readCpuPower(path))

	for _, sample := range []string{"", "invalid", "-1", "NaN", "+Inf"} {
		require.NoError(t, os.WriteFile(path, []byte(sample), 0600))
		require.Nil(t, readCpuPower(path), sample)
	}

	require.NoError(t, os.WriteFile(path, []byte("0.00\n"), 0600))
	require.Equal(t, new(0.0), readCpuPower(path))
	require.NoError(t, os.WriteFile(path, []byte("12.34\n"), 0600))
	require.Equal(t, new(12.34), readCpuPower(path))

	old := time.Now().Add(-time.Minute)
	require.NoError(t, os.Chtimes(path, old, old))
	require.Nil(t, readCpuPower(path))
}
