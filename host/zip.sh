#!/bin/zsh
# Signed in: do the big text files arrive compressed, and does a second visit skip them?   zsh zip.sh <built site> <address>
S=$1; U=$2; J=$(mktemp); trap "rm -f $J" EXIT; bad=0
curl -s -o /dev/null -c $J --data-urlencode "password@$HOME/.config/dewey-ancestry/site-password" $U/sign-in
for f in $(cd $S; find . -type f \( -name '*.json' -o -name '*.js' -o -name '*.css' -o -name '*.svg' -o -name '*.html' -o -name '*.bin' \) -size +1k | sed 's|^\./||' | sort | awk -F/ '{e=$NF; sub(/.*\./,"",e); d=$1"/"e; if (n[d]++<3) print}'); do
  H=$(curl -s -b $J -H 'Accept-Encoding: gzip, br, zstd' -D - -o /dev/null -w 'SIZE %{size_download} %{http_code}' "$U/${f%index.html}")
  enc=$(print -r -- "$H" | tr -d '\r' | awk 'tolower($1)=="content-encoding:"{print $2}'); tag=$(print -r -- "$H" | tr -d '\r' | awk 'tolower($1)=="etag:"{print $2}'); size=$(print -r -- "$H" | awk '/^SIZE/{print $2" "$3}')
  again=$(curl -s -b $J -H 'Accept-Encoding: gzip, br, zstd' -H "If-None-Match: $tag" -o /dev/null -w '%{http_code}' "$U/${f%index.html}")
  printf '%-44s %9d plain  %9s sent (status)  %-6s again: %s\n' $f $(stat -f %z $S/$f) "$size" "${enc:-NONE}" $again
done
print "signed out: $(curl -s -H 'Accept-Encoding: br' -o /dev/null -w '%{http_code}' $U/data/site.json)"
