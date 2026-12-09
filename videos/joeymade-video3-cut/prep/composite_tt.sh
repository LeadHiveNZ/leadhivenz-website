#!/usr/bin/env bash
# Re-cut footage (cut.mkv, untouched HLG pixels apart from the watermark fill) + last frame held under the end card,
# overlay composited via the SDR->HLG LUT. Silent stereo track so it plays everywhere (voiceover goes in later).
set -euo pipefail
CUT=$1; OV=$2; OUT=$3; HOLD=$4; DUR=$5
FC="[0:v]tpad=stop_mode=clone:stop_duration=${HOLD}[base];[1:v]split[o1][o2];[o2]alphaextract,format=gray10le[al];[o1]zscale=min=bt709:rin=tv:m=gbr:r=full:tin=bt709:t=bt709:pin=bt709:p=bt709,format=gbrp16le,lut3d=file=sdr2hlg.cube:interp=tetrahedral,zscale=min=gbr:rin=full:tin=arib-std-b67:pin=bt2020:m=bt2020nc:r=tv:t=arib-std-b67:p=bt2020,format=yuv444p10le[oc];[oc][al]alphamerge[ov];[base][ov]overlay=0:0:format=yuv444p10:eof_action=pass,format=yuv420p10le[v]"
XP="log-level=error:colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc:range=limited"
rm -f x265_2pass*
ffmpeg -v error -y -i "$CUT" -i "$OV" -filter_complex "$FC" -map "[v]" -an -c:v libx265 -preset slow -b:v 15500k -pix_fmt yuv420p10le -x265-params "$XP:pass=1" -t "$DUR" -f null /dev/null
ffmpeg -v error -y -i "$CUT" -i "$OV" -f lavfi -i "anullsrc=r=44100:cl=stereo" -filter_complex "$FC" -map "[v]" -map 2:a -c:a aac -b:a 128k -c:v libx265 -preset slow -b:v 15500k -pix_fmt yuv420p10le -x265-params "$XP:pass=2" -tag:v hvc1 -color_primaries bt2020 -color_trc arib-std-b67 -colorspace bt2020nc -color_range tv -t "$DUR" -movflags +faststart "$OUT"
rm -f x265_2pass*
ffprobe -v error -show_entries stream=codec_name,nb_frames,duration:format=duration,size -of compact "$OUT"
