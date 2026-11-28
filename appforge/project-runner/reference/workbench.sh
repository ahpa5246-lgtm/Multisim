#!/bin/sh
# Launch the real numerical desktop, not an HTML imitation.
set -eu
exec octave --gui "$@"
