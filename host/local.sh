#!/bin/zsh
# Runs the door on this Mac only, in front of a built site, with the test password:  zsh local.sh <built site>   (stop with: zsh local.sh stop)
cd ${0:A:h}; T=../.context/tmp/host; WRANGLER=../node_modules/wrangler/bin/wrangler.js; pkill -f 'wrangler.js dev --port 8799'; sleep 1; rm -rf $T/dev $T/dev.env $T/dev.log .wrangler
[ "$1" = stop ] && exit 0
umask 077; mkdir -p $T
node -e "
const c=require('crypto'),pw=require('fs').readFileSync(process.argv[1],'utf8').trim(),k=c.randomBytes(32).toString('hex');
console.log('LOCAL=1\nPASSWORD_KEY='+k+'\nCOOKIE_KEY='+c.randomBytes(32).toString('hex')+'\nPASSWORD_PRINT='+c.createHmac('sha256',k).update('password:'+pw).digest('hex'))" ~/.config/dewey-ancestry/test-password > $T/dev.env
WRANGLER_SEND_METRICS=false nohup node $WRANGLER dev --port 8799 ${=CONFIG:+--config $CONFIG} --ip 127.0.0.1 --local --assets $1 --persist-to $T/dev --env-file $T/dev.env > $T/dev.log 2>&1 &
for i in {1..40}; do curl -s -o /dev/null -m 2 http://localhost:8799 && { echo ready; exit 0; }; sleep 1; done; tail -5 $T/dev.log; exit 1
