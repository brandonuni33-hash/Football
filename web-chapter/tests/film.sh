#!/usr/bin/env bash
# Run after film.mjs for both builds. Set FONT to a bold condensed font.
set -euo pipefail
out=${1:-captures}
font=${FONT:-/usr/share/fonts/truetype/artifacts/barlow-condensed/BarlowCondensed_700Bold.ttf}
mkdir -p "$out"
title="drawtext=fontfile=$font:fontsize=36:y=21"
base="hstack=inputs=2,pad=1280:690:0:78:color=0x08111d,drawbox=x=638:y=78:w=4:h=540:color=0x08111d:t=fill,$title:x=30:fontcolor=white:text='01   /   VERSION ORIGINALE',$title:x=670:fontcolor=0xffbd36:text='02   /   NOUVEAUX PERSONNAGES',drawtext=fontfile=$font:fontsize=26:x=w-tw-26:y=639:fontcolor=0xffbd36:text='STREET TO PRO'"
lower="drawtext=fontfile=$font:fontsize=29:x=30:y=637:fontcolor=white"
still() {
 ffmpeg -y -loglevel error -i "captures/v1/$1.jpg" -i "captures/v2/$1.jpg" -filter_complex "[0:v][1:v]$base,$lower:text='$3'" -frames:v 1 -q:v 2 "$out/$2.jpg"
}
still portrait2 STP_Visages "CRÉATION DU JOUEUR    /    MÊME TEINT ET MÊME COUPE"
still 0049 STP_Frappe "FRAPPE    /    DERNIÈRE IMAGE AVANT LE DÉPART DU BALLON"
ffmpeg -y -loglevel error -framerate 30 -i captures/v1/%04d.jpg -framerate 30 -i captures/v2/%04d.jpg -loop 1 -framerate 30 -t 2 -i "$out/STP_Visages.jpg" -filter_complex "
 [0:v][1:v]$base,split=3[play][strike][pass];
 [play]$lower:text='CONDUITE   /   FRAPPE':enable='lt(n,84)',$lower:text='FEINTE   /   PASSE':enable='between(n,84,155)',$lower:text='MARCHE   /   DEMI-TOUR':enable='gte(n,156)',format=yuv420p,setsar=1[normal];
 [strike]trim=start_frame=12:end_frame=72,setpts=2*(PTS-STARTPTS),fps=30,$lower:text='RALENTI   × 0.5     /     RÉCEPTION ET FRAPPE',format=yuv420p,setsar=1[slow1];
 [pass]trim=start_frame=90:end_frame=150,setpts=2*(PTS-STARTPTS),fps=30,$lower:text='RALENTI   × 0.5     /     FEINTE ET PASSE',format=yuv420p,setsar=1[slow2];
 [2:v]format=yuv420p,setsar=1[face];
 [face][normal][slow1][slow2]concat=n=4:v=1:a=0,fps=30,format=yuv420p[out]" -map '[out]' -c:v libx264 -preset fast -crf 16 -movflags +faststart -threads 4 "$out/STP_V1_V2.mp4"
