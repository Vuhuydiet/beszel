from collections import deque
from pathlib import Path
import time


INTERVAL = 15
PACKAGE = Path("/sys/class/powercap/intel-rapl:0")
OUTPUT = Path("/run/beszel-cpu-power/watts")


def sample_package_power(package, output):
    if (package / "name").read_text().strip() != "package-0":
        raise ValueError("Expected the Intel package-0 RAPL zone")
    energy_range = int((package / "max_energy_range_uj").read_text())
    if energy_range <= 0:
        raise ValueError("Invalid RAPL energy range")

    samples = deque(maxlen=4)
    previous_energy = int((package / "energy_uj").read_text())
    previous_time = time.clock_gettime(time.CLOCK_BOOTTIME)
    temporary = output.with_suffix(".tmp")

    while True:
        time.sleep(INTERVAL)
        energy = int((package / "energy_uj").read_text())
        now = time.clock_gettime(time.CLOCK_BOOTTIME)
        elapsed = now - previous_time
        delta = (energy - previous_energy) % energy_range
        previous_energy, previous_time = energy, now

        # A long gap indicates suspend. A jump above 1 kW indicates a counter reset on this host.
        if elapsed > 2 * INTERVAL or delta > 1000 * elapsed * 1_000_000:
            samples.clear()
            output.unlink(missing_ok=True)
            continue

        samples.append((delta, elapsed))
        if len(samples) == samples.maxlen:
            watts = sum(delta for delta, _ in samples) / sum(elapsed for _, elapsed in samples) / 1_000_000
            temporary.write_text(f"{watts:.2f}\n")
            temporary.replace(output)


if __name__ == "__main__":
    sample_package_power(PACKAGE, OUTPUT)
