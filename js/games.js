(function () {
  var area = document.getElementById('gameArea');
  var controls = document.getElementById('gameControls');
  var title = document.getElementById('gameTitle');
  var note = document.getElementById('gameNote');
  var current = null;

  function clear() {
    if (current && current.destroy) current.destroy();
    area.innerHTML = '';
    controls.innerHTML = '';
  }
  function btn(label, fn) {
    var b = document.createElement('button');
    b.className = 'gbtn'; b.textContent = label; b.onclick = fn; controls.appendChild(b); return b;
  }
  function stat() { var s = document.createElement('div'); s.className = 'game-stats'; area.appendChild(s); return s; }

  function setGame(name) {
    clear();
    document.querySelectorAll('.game-pick').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-game') === name);
    });
    if (name === 'snake') current = startSnake();
    else if (name === 'mines') current = startMines();
    else current = startTTT();
  }

  /* SNAKE */
  function startSnake() {
    title.textContent = 'Змейка';
    note.textContent = 'Стрелки/WASD или кнопки. Можно проходить сквозь стены. Не врежься в себя.';
    var c = document.createElement('canvas');
    c.width = 360; c.height = 360; c.id = 'snakeCanvas';
    var stats = stat(); area.appendChild(c);
    var ctx = c.getContext('2d');
    var size = 18, n = 20, snake, dir, food, score, timer, dead, speed=140;
    function placeFood() {
      do { food = {x: Math.floor(Math.random()*n), y: Math.floor(Math.random()*n)}; }
      while (snake.some(function(s){ return s.x===food.x && s.y===food.y; }));
    }
    function reset() { snake=[{x:10,y:10},{x:9,y:10},{x:8,y:10}]; dir={x:1,y:0}; score=0; dead=false; placeFood(); draw(); }
    function draw() {
      ctx.fillStyle='#111'; ctx.fillRect(0,0,c.width,c.height);
      ctx.fillStyle='#ff3b3b'; ctx.fillRect(food.x*size,food.y*size,size-1,size-1);
      snake.forEach(function(s,i){ ctx.fillStyle = i===0 ? '#b6ff5c' : '#7CFC00'; ctx.fillRect(s.x*size,s.y*size,size-1,size-1); });
      stats.textContent = 'Счёт: ' + score + (dead ? ' — Игра окончена' : '');
    }
    function step() {
      if (dead) return;
      var head = {x: snake[0].x + dir.x, y: snake[0].y + dir.y};
      if (head.x < 0) head.x = n - 1;
      if (head.x >= n) head.x = 0;
      if (head.y < 0) head.y = n - 1;
      if (head.y >= n) head.y = 0;
      if (snake.some(function(s){return s.x===head.x&&s.y===head.y;})) { dead=true; draw(); return; }
      snake.unshift(head);
      if (head.x===food.x && head.y===food.y) { score++; placeFood(); } else { snake.pop(); }
      draw();
    }
    function setDir(x,y){ if (dead) return; if (snake.length>1 && snake[0].x+x===snake[1].x && snake[0].y+y===snake[1].y) return; dir={x:x,y:y}; }
    function onKey(e){
      var k=e.key.toLowerCase();
      if(k==='arrowup'||k==='w') setDir(0,-1);
      else if(k==='arrowdown'||k==='s') setDir(0,1);
      else if(k==='arrowleft'||k==='a') setDir(-1,0);
      else if(k==='arrowright'||k==='d') setDir(1,0);
    }
    document.addEventListener('keydown', onKey);
    var pad = document.createElement('div');
    pad.style.display = 'grid';
    pad.style.gridTemplateColumns = '56px 56px 56px';
    pad.style.gridTemplateRows = '56px 56px 56px';
    pad.style.gap = '6px';
    pad.style.justifyContent = 'center';
    pad.style.alignItems = 'center';
    function padBtn(label,x,y,col,row){
      var b=document.createElement('button'); b.className='gbtn'; b.textContent=label;
      b.style.width='56px'; b.style.height='56px'; b.style.padding='0'; b.style.fontSize='20px';
      b.style.gridColumn=String(col); b.style.gridRow=String(row);
      b.onclick=function(){ setDir(x,y); }; pad.appendChild(b);
    }
    padBtn('⬆',0,-1,2,1);
    padBtn('⬅',-1,0,1,2);
    padBtn('⬇',0,1,2,3);
    padBtn('➡',1,0,3,2);
    controls.appendChild(pad);
    var r=document.createElement('button'); r.className='gbtn'; r.textContent='Заново'; r.onclick=reset; controls.appendChild(r);
    reset(); timer=setInterval(step,speed);
    return { destroy:function(){ clearInterval(timer); document.removeEventListener('keydown', onKey);} };
  }

  /* MINES */
  function startMines() {
    title.textContent = 'Сапёр';
    note.textContent = 'Открой все клетки без мин. ЛКМ — открыть, ПКМ — флаг. Первый клик безопасный.';
    var statsEl = stat();
    var wrap = document.createElement('div');
    var grid = document.createElement('div'); grid.className='ms-grid';
    wrap.appendChild(grid); area.appendChild(wrap);
    var cfg = { easy:{w:8,h:8,m:10}, normal:{w:9,h:9,m:10}, hard:{w:12,h:12,m:24} };
    var diff='normal', W,H,M,cells,over,first,flags;
    function idx(x,y){return y*W+x;} function inb(x,y){return x>=0&&y>=0&&x<W&&y<H;}
    function neighbors(x,y){ var r=[]; for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++){ if(dx||dy){ var nx=x+dx,ny=y+dy; if(inb(nx,ny)) r.push(idx(nx,ny)); } } return r; }
    function setDiff(d){ diff=d; reset(); renderControls(); }
    function reset(){
      W=cfg[diff].w; H=cfg[diff].h; M=cfg[diff].m; over=false; first=true; flags=0;
      grid.innerHTML=''; grid.style.gridTemplateColumns='repeat('+W+',34px)';
      cells=[]; for(var i=0;i<W*H;i++) cells.push({mine:false,open:false,flag:false,n:0,el:null});
      cells.forEach(function(cell,i){
        var el=document.createElement('div'); el.className='ms-cell'; cell.el=el;
        el.oncontextmenu=function(e){ e.preventDefault(); toggleFlag(i); };
        el.onclick=function(){ openCell(i); };
        grid.appendChild(el);
      });
      render();
    }
    function plantMines(safeIdx){
      var banned={}; banned[safeIdx]=true; var sx=safeIdx%W, sy=Math.floor(safeIdx/W);
      neighbors(sx,sy).forEach(function(i){ banned[i]=true; });
      var placed=0; while(placed<M){ var p=Math.floor(Math.random()*cells.length); if(!cells[p].mine && !banned[p]){ cells[p].mine=true; placed++; } }
      for(var y=0;y<H;y++)for(var x=0;x<W;x++){ var c=cells[idx(x,y)]; if(!c.mine) c.n = neighbors(x,y).filter(function(i){return cells[i].mine;}).length; }
    }
    function render(){
      var left=M - flags;
      var win=cells.length && cells.filter(function(c){return c.open;}).length === W*H-M;
      statsEl.textContent = 'Сложность: ' + diff + ' | Мины: ' + left + (over ? ' — Бум! Ты проиграл.' : (win ? ' — Победа!' : ''));
      cells.forEach(function(c){
        c.el.className='ms-cell'+(c.open?' open':'')+(c.flag?' flag':'');
        c.el.textContent = c.open ? (c.mine ? '💣' : (c.n||'')) : (c.flag ? '🚩' : '');
        c.el.style.color = c.open && c.n ? ['','#6cf','#7f7','#f77','#c9f','#fc6','#6ff','#ddd','#999'][c.n] : '';
      });
    }
    function openCell(i){
      var c=cells[i]; if(over||c.open||c.flag) return;
      if(first){ plantMines(i); first=false; }
      c.open=true;
      if(c.mine){ over=true; cells.forEach(function(x){ if(x.mine) x.open=true; }); render(); return; }
      if(c.n===0){ var x=i%W,y=Math.floor(i/W); neighbors(x,y).forEach(function(n){ if(!cells[n].open) openCell(n); }); }
      render();
    }
    function toggleFlag(i){ if(over||cells[i].open) return; cells[i].flag=!cells[i].flag; flags += cells[i].flag?1:-1; render(); }
    function renderControls(){
      controls.innerHTML='';
      [['easy','Лёгкая'],['normal','Норм'],['hard','Сложная']].forEach(function(d){
        var b=btn(d[1], function(){ setDiff(d[0]); }); if(diff===d[0]) b.style.borderColor='var(--accent)';
      });
      btn('Заново', reset);
    }
    renderControls(); reset();
    return { destroy:function(){} };
  }

  /* TIC TAC TOE */
  function startTTT() {
    title.textContent = 'Крестики-нолики';
    note.textContent = 'Ты играешь за X. Бот думает перед ходом.';
    var statsEl=stat();
    var grid=document.createElement('div'); grid.className='ttt-grid'; area.appendChild(grid);
    var board, over, busy, diff='hard';
    function reset(){ board=Array(9).fill(''); over=false; busy=false; grid.innerHTML=''; for(var i=0;i<9;i++){ (function(i){ var el=document.createElement('div'); el.className='ttt-cell'; el.onclick=function(){ move(i); }; grid.appendChild(el); })(i); } render(); }
    function win(b,p){ var lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]; return lines.some(function(l){ return l.every(function(i){ return b[i]===p; }); }); }
    function emptyCells(b){ return b.map(function(v,i){return v?null:i;}).filter(function(v){return v!==null;}); }
    function render(msg){
      var els=grid.querySelectorAll('.ttt-cell'); board.forEach(function(v,i){ els[i].textContent=v; });
      if(msg){ statsEl.textContent=msg; return; }
      if(win(board,'X')) statsEl.textContent='Ты победил!';
      else if(win(board,'O')) statsEl.textContent='Бот победил.';
      else if(board.every(Boolean)) statsEl.textContent='Ничья.';
      else statsEl.textContent='Сложность: ' + (diff==='easy'?'лёгкая':diff==='normal'?'нормальная':'сложная') + ' | Твой ход (X)';
    }
    function minimax(b, isMax){
      if(win(b,'O')) return {score:10};
      if(win(b,'X')) return {score:-10};
      var empt=emptyCells(b); if(!empt.length) return {score:0};
      var best = {score: isMax ? -999 : 999, idx: empt[0]};
      for(var k=0;k<empt.length;k++){
        var i=empt[k]; b[i]=isMax?'O':'X';
        var r=minimax(b,!isMax); b[i]='';
        if(isMax){ if(r.score>best.score) best={score:r.score,idx:i}; }
        else { if(r.score<best.score) best={score:r.score,idx:i}; }
      }
      return best;
    }
    function aiMove(){
      var empt=emptyCells(board); if(!empt.length) return null;
      if(diff==='easy') return empt[Math.floor(Math.random()*empt.length)];
      if(diff==='normal'){
        if(Math.random()<0.45) return empt[Math.floor(Math.random()*empt.length)];
        // try win/block then random
      }
      // win
      for(var k=0;k<empt.length;k++){ var i=empt[k]; board[i]='O'; if(win(board,'O')){ board[i]=''; return i; } board[i]=''; }
      // block
      for(var k2=0;k2<empt.length;k2++){ var j=empt[k2]; board[j]='X'; if(win(board,'X')){ board[j]=''; return j; } board[j]=''; }
      if(diff==='normal'){
        if(board[4]==='') return 4;
        return empt[Math.floor(Math.random()*empt.length)];
      }
      return minimax(board,true).idx;
    }
    function move(i){
      if(over||busy||board[i]) return;
      board[i]='X'; render();
      if(win(board,'X')||board.every(Boolean)){ over=true; render(); return; }
      busy=true; render('Бот думает...');
      setTimeout(function(){
        var a=aiMove(); if(a!=null && !over) board[a]='O';
        busy=false;
        if(win(board,'O')||board.every(Boolean)) over=true;
        render();
      }, 550);
    }
    function renderControls(){
      controls.innerHTML='';
      [['easy','Лёгкая'],['normal','Нормальная'],['hard','Сложная']].forEach(function(d){
        var b=btn(d[1], function(){ diff=d[0]; renderControls(); reset(); }); if(diff===d[0]) b.style.borderColor='var(--accent)';
      });
      btn('Заново', reset);
    }
    renderControls(); reset();
    return { destroy:function(){} };
  }

  document.querySelectorAll('.game-pick').forEach(function (b) {
    b.addEventListener('click', function () { setGame(b.getAttribute('data-game')); });
  });

  setGame('snake');
})();





