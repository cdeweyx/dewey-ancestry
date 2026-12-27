#!/bin/zsh
# Every folder check, before a copy goes up. Any failure means it stays off: zsh host/before-upload.sh
cd ${0:A:h}; D=~/Documents/development/projects.nosync/dewey-ancestry-data; R=${0:A:h:h}; H=$D/site/hosted
# The password page and the two pictures anybody can see. The real ones are in the data folder's door/, and a plain stand-in never goes online. It takes a second, so it comes first, even while a browser run is going.
node check-open.mjs --real $D || { echo "STOP: don't upload"; exit 1 }
# check-pages.mjs needs about 1.9 GB, so not while memory is tight or somebody's browser run is going.
(( $(sysctl -n kern.memorystatus_vm_pressure_level) == 1 )) || { echo "NOT STARTED: memory pressure isn't normal"; exit 3 }
[[ -d $D/browser-in-use ]] && { echo "NOT STARTED: a browser run is going"; exit 3 }
stamp() { find $H -type f -exec stat -f '%N %z %m' {} + | sort | shasum | cut -c1-16 }
was=$(stamp); mkdir -p ../.context/tmp; out=$(mktemp -d ../.context/tmp/before-upload.XXXXXX); bad=0
# With a door-live.sha here (the live door's own sum), the door has to be the one that's live.
if [[ ! -f door-live.sha ]]; then echo "NOTE: no door-live.sha here, so this doesn't say whether src/worker.js is the live door"; elif [[ $(shasum -a 256 src/worker.js | cut -c1-64) != $(cat door-live.sha) ]]; then echo "NOT STARTED: src/worker.js isn't the door that's live"; exit 3; fi
# One after the other, on two cores at most, or about one with CORES=1 (beside check-strips.py).
export UV_THREADPOOL_SIZE=${CORES:-2} VIPS_CONCURRENCY=1 CORES=${CORES:-2}
check() { echo "== $1"; local n=$1; shift; { TIMEFMT='%E, %P of one core'; time nice "$@" > $out/$n 2> $out/$n.err } 2>&1 || bad=1; cat $out/$n $out/$n.err | cut -c1-300 }
check views node check-views.mjs $H $D $R
check finds node check-folder.mjs $H $D $R
check pages node check-pages.mjs $H $D $R
rm -r $out; [[ $(stamp) == $was ]] || { echo "The copy changed while it was being checked. Run this again"; bad=1 }
(( bad )) && { echo "STOP: don't upload"; exit 1 }; echo "Folder checks pass: $was"
