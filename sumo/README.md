# Optional SUMO transfer experiment

This adapter creates a SUMO network in a temporary directory and runs four controllers in closed loop. Python reads lane observations with TraCI. The Node bridge returns the same JavaScript signal decisions used in the browser. The network and route files disappear when the process finishes.

## Installation

Use Python 3.12, Node 24 and a platform supported by the SUMO packages. Run from the repository root.

**Windows PowerShell**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r sumo/requirements.txt
$env:Path = "$PWD\.venv\Scripts;" + $env:Path
.\.venv\Scripts\python.exe sumo/replay.py --scenario 1 --seed 42
```

**Linux**

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r sumo/requirements.txt
python sumo/replay.py --scenario 1 --seed 42
```

The program expects `sumo`, `netconvert` and `node` on PATH. The JavaScript bridge uses Node built-ins and the saved model. No browser build is needed. Scenarios 0 through 3 are balanced, morning peak, tidal reversal and emergency.

## Example

A ten-minute morning run with seed 42 generated 916 requests under every policy. The committed [example](example.json) was run with Eclipse SUMO 1.24.0 on Linux.

| Controller | Entered | Completed | Halting and pending vehicle-seconds |
| --- | ---: | ---: | ---: |
| Fixed time | 866 | 673 | 52,403 |
| Green wave | 865 | 718 | 31,383 |
| Queue pressure | 916 | 786 | 14,751 |
| Q-learning | 916 | 786 | 13,020 |

This is one transfer check. SUMO uses its own car-following, insertion and junction behaviour. The adapter approximates the browser's occupancy windows using distances to the lane end and from the downstream lane start. The last column sums the number of halted vehicles on external road edges and pending insertions each second. It excludes internal junction edges. Keep its results separate from the browser benchmark.
