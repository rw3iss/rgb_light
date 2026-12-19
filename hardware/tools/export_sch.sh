#!/usr/bin/env bash
# ERC report, PDF, netlist and BOM from a board's schematic.
# Usage: ./export_sch.sh <board-dir> <project>     e.g. ./export_sch.sh driver aqualight-driver
set -euo pipefail
D=$1; P=$2
cd "$(dirname "$0")/../$D"
S=$P.kicad_sch
kicad-cli sch erc --severity-all -o erc-report.txt "$S" | tail -1
kicad-cli sch export pdf -o $P.pdf "$S" >/dev/null
kicad-cli sch export netlist -o $P.net "$S" >/dev/null
kicad-cli sch export bom --fields 'Reference,Value,Footprint,MPN,Manufacturer,LCSC,${QUANTITY}' \
  --labels 'Refs,Value,Footprint,MPN,Manufacturer,LCSC,Qty' --group-by 'Value,Footprint,MPN' \
  --ref-range-delimiter '' -o $P-bom.csv "$S" >/dev/null
rm -f $P.kicad_prl
echo "exports done: $D"
