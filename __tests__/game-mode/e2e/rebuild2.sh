S=/tmp/claude-0/s/812420227617/scratchpad; cd /home/user/app; . $S/env.sh
kill $(cat $S/start.pid) 2>/dev/null
node scripts/integration/sastavi.mjs --prepisi --modul game=../game --modul pretplate=../maturiraj/pretplate | tail -1
node node_modules/next/dist/bin/next build > $S/build.log 2>&1 || { grep -n -A8 rror $S/build.log | head -30; exit 1; }
nohup node node_modules/next/dist/bin/next start -p 3100 > $S/start.log 2>&1 & echo $! > $S/start.pid; sleep 3; echo ok
