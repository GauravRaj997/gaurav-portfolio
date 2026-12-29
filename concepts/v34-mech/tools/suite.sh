#!/bin/sh
# All browser tests in eight parts, one after the other: each part gives its temporary files back before the next begins.
cd "$(dirname "$0")/.." || exit 1
: > .cache/suite.log
for i in ${*:-1 2 3 4 5 6 7 8}; do echo "PART $i, free $(df -m /System/Volumes/Data | awk 'END{print $4}') MB" >> .cache/suite.log; PORT=4936 FORM_PORT=4937 npx playwright test --trace off --workers 2 --output .cache/tr$i --shard=$i/8 >> .cache/suite.log 2>&1; sleep 3; done
echo DONE >> .cache/suite.log
