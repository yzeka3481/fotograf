document.addEventListener('DOMContentLoaded', () => {
    // AUDIO
    let audioCtx = null;
    function initAudio() { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
    window.playSound = function(type) {
        initAudio(); if(audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
        osc.connect(gain); gain.connect(audioCtx.destination);
        if (type === 'click') { osc.type = 'sine'; osc.frequency.setValueAtTime(500, audioCtx.currentTime); osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.1); gain.gain.setValueAtTime(0.2, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1); osc.start(); osc.stop(audioCtx.currentTime + 0.1); }
        else if (type === 'success') { osc.type = 'square'; osc.frequency.setValueAtTime(400, audioCtx.currentTime); osc.frequency.setValueAtTime(600, audioCtx.currentTime + 0.1); gain.gain.setValueAtTime(0.1, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2); osc.start(); osc.stop(audioCtx.currentTime + 0.2); }
        else if (type === 'wrong') { osc.type = 'sawtooth'; osc.frequency.setValueAtTime(200, audioCtx.currentTime); osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.3); gain.gain.setValueAtTime(0.2, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3); osc.start(); osc.stop(audioCtx.currentTime + 0.3); }
        else if (type === 'milestone') { osc.type = 'triangle'; osc.frequency.setValueAtTime(440, audioCtx.currentTime); osc.frequency.setValueAtTime(554.37, audioCtx.currentTime + 0.1); osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.2); gain.gain.setValueAtTime(0.3, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5); osc.start(); osc.stop(audioCtx.currentTime + 0.5); }
        else if (type === 'badge') { osc.type = 'sine'; osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2); osc.frequency.setValueAtTime(1046.50, audioCtx.currentTime + 0.3); gain.gain.setValueAtTime(0.3, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.8); osc.start(); osc.stop(audioCtx.currentTime + 0.8); }
    }

    // SPA Router
    window.showScreen = function(screenId) {
        playSound('click');
        document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
        document.getElementById(screenId).classList.remove('hidden');
    }

    // ====== RHYTHMIC COUNTING LOGIC (EXISTING) ======
    const BADGES = { 'first_play': { icon: '🎯', name: 'İlk Adım' }, 'combo_3': { icon: '🔥', name: 'Sıcak Seri' }, 'combo_10': { icon: '⚡', name: 'Yıldırım' }, 'fast_time': { icon: '🚀', name: 'Roket Hızı' }, 'goal_reached': { icon: '🏆', name: 'Hedef Avcısı' } };
    let myBadges = JSON.parse(localStorage.getItem('rhythmicBadges')) || [];
    let rhMode='learn', rhDir='forward', rhGameType='countdown', rhStep=0, rhTotal=0, rhLimit=100, rhScore=0, rhCombo=0, rhTime=0, rhInterval=null, rhPlaying=false, rhSessBadges=[];

    document.getElementById('mode-learn').onclick = () => { playSound('click'); rhMode='learn'; document.getElementById('mode-learn').classList.add('active'); document.getElementById('mode-game').classList.remove('active'); document.getElementById('game-type-selector').classList.add('hidden'); resetRh(); if(rhStep) startRh(rhStep); }
    document.getElementById('mode-game').onclick = () => { playSound('click'); rhMode='game'; document.getElementById('mode-game').classList.add('active'); document.getElementById('mode-learn').classList.remove('active'); document.getElementById('game-type-selector').classList.remove('hidden'); resetRh(); if(rhStep) startRh(rhStep); }
    document.getElementById('dir-forward').onclick = () => { playSound('click'); rhDir='forward'; document.getElementById('dir-forward').classList.add('active'); document.getElementById('dir-backward').classList.remove('active'); resetRh(); if(rhStep) startRh(rhStep); }
    document.getElementById('dir-backward').onclick = () => { playSound('click'); rhDir='backward'; document.getElementById('dir-backward').classList.add('active'); document.getElementById('dir-forward').classList.remove('active'); resetRh(); if(rhStep) startRh(rhStep); }
    document.getElementById('gt-countdown').onclick = () => { playSound('click'); rhGameType='countdown'; document.getElementById('gt-countdown').classList.add('active'); document.getElementById('gt-stopwatch').classList.remove('active'); resetRh(); if(rhStep) startRh(rhStep); }
    document.getElementById('gt-stopwatch').onclick = () => { playSound('click'); rhGameType='stopwatch'; document.getElementById('gt-stopwatch').classList.add('active'); document.getElementById('gt-countdown').classList.remove('active'); resetRh(); if(rhStep) startRh(rhStep); }

    document.querySelectorAll('#screen-rhythmic .num-btn').forEach(btn => {
        btn.onclick = () => { playSound('click'); resetRh(); rhStep = parseInt(btn.getAttribute('data-step')); startRh(rhStep); }
    });
    
    document.getElementById('next-btn').onclick = () => { playSound('click'); nextRhLearn(); };
    document.querySelectorAll('#screen-rhythmic .reset-btn').forEach(btn => { btn.onclick = () => { playSound('click'); resetRh(); if (rhStep) startRh(rhStep); }});
    document.getElementById('start-timer-btn').onclick = () => { playSound('click'); startRhTimerGame(); };
    document.getElementById('play-again-btn').onclick = () => { playSound('click'); resetRh(); if(rhStep) startRh(rhStep); };

    function resetRh() { clearInterval(rhInterval); rhPlaying = false; document.getElementById('timer-box').classList.remove('urgent'); document.getElementById('game-over-screen').classList.add('hidden'); rhSessBadges = []; }
    function startRh(step) {
        rhLimit = step * 10;
        rhTotal = rhDir === 'forward' ? 0 : rhLimit;
        document.getElementById('step-suffix').textContent = rhDir === 'forward' ? `'şer ileri sayıyoruz! (Hedef: ${rhLimit}) 🚀` : `'şer geri sayıyoruz! (Hedef: 0) 🚁`;
        document.getElementById('step-display').textContent = step; document.getElementById('current-number').textContent = rhTotal; document.getElementById('history-list').innerHTML = '';
        document.getElementById('game-area').classList.remove('hidden');
        addRhHistory(rhTotal);
        if (rhMode === 'learn') {
            document.getElementById('learn-controls').classList.remove('hidden'); document.getElementById('game-options').classList.add('hidden'); document.getElementById('game-hud').classList.add('hidden'); document.getElementById('start-overlay').classList.add('hidden'); document.getElementById('next-btn').disabled = false;
        } else {
            document.getElementById('learn-controls').classList.add('hidden'); document.getElementById('game-options').classList.add('hidden'); document.getElementById('game-hud').classList.remove('hidden'); document.getElementById('start-overlay').classList.remove('hidden');
            rhScore = 0; rhCombo = 0; document.getElementById('score-display').textContent = rhScore; document.getElementById('combo-box').classList.add('hidden');
            rhTime = rhGameType === 'countdown' ? 60 : 0; document.getElementById('timer-display').textContent = rhGameType === 'countdown' ? rhTime + " sn" : "0.0 sn";
        }
    }
    function startRhTimerGame() {
        rhPlaying = true; document.getElementById('start-overlay').classList.add('hidden'); document.getElementById('game-options').classList.remove('hidden'); checkRhBadge('first_play'); generateRhOptions();
        rhInterval = setInterval(() => {
            if(rhGameType === 'countdown') { rhTime--; document.getElementById('timer-display').textContent = rhTime + " sn"; if(rhTime <= 10) document.getElementById('timer-box').classList.add('urgent'); else document.getElementById('timer-box').classList.remove('urgent'); if(rhTime <= 0) endRhGame("Süre Bitti!", `Toplam Skor: ${rhScore} ⭐`); } 
            else { rhTime += 0.1; document.getElementById('timer-display').textContent = rhTime.toFixed(1) + " sn"; }
        }, 100);
    }
    function endRhGame(title, desc) { clearInterval(rhInterval); rhPlaying = false; document.getElementById('game-options').classList.add('hidden'); document.getElementById('game-over-screen').classList.remove('hidden'); document.getElementById('timer-box').classList.remove('urgent'); document.getElementById('game-over-title').textContent = title; document.getElementById('game-over-desc').innerHTML = `<strong>${desc}</strong>`; if (rhSessBadges.length > 0) { playSound('badge'); document.getElementById('new-badge-text').textContent = `🎉 Yeni Rozet Kazandın!`; confettiCall(150); } else { playSound('milestone'); confettiCall(40); } }
    function generateRhOptions() {
        if (!rhPlaying) return;
        let correct = rhDir === 'forward' ? rhTotal + rhStep : rhTotal - rhStep;
        let opts = [correct];
        while (opts.length < 3) {
            let wrong = correct + (Math.floor(Math.random()*3)+1)*(Math.random()>0.5?1:-1);
            if(Math.random()>0.5) wrong = correct + (rhStep*(Math.random()>0.5?1:-1)) + (Math.random()>0.5?1:-1);
            if(wrong !== correct && !opts.includes(wrong)) opts.push(wrong);
        }
        opts.sort(()=>Math.random()-0.5);
        document.getElementById('options-container').innerHTML = '';
        opts.forEach(opt => {
            let btn = document.createElement('button'); btn.className = 'option-btn'; btn.textContent = opt;
            btn.onclick = () => {
                if(opt === correct) {
                    playSound('success'); btn.classList.add('correct'); Array.from(document.getElementById('options-container').children).forEach(b=>b.disabled=true);
                    rhScore++; rhCombo++; document.getElementById('score-display').textContent = rhScore;
                    if(rhCombo>=2){ document.getElementById('combo-box').classList.remove('hidden'); document.getElementById('combo-display').textContent = rhCombo; }
                    if(rhCombo===3) checkRhBadge('combo_3'); if(rhCombo===10) checkRhBadge('combo_10');
                    setTimeout(()=>{
                        rhTotal = correct; updateRhDisplay();
                        if((rhDir==='forward' && rhTotal>=rhLimit) || (rhDir==='backward' && rhTotal<=0)){
                            checkRhBadge('goal_reached'); if(rhGameType==='stopwatch' && rhTime<30) checkRhBadge('fast_time');
                            endRhGame("Harika! Hedefe Ulaştın! 🎈", rhGameType==='stopwatch' ? `Süren: ${rhTime.toFixed(1)} Saniye ⏱️` : `Kalan Süre: ${rhTime} sn, Skor: ${rhScore} ⭐`);
                        } else generateRhOptions();
                    },500);
                } else {
                    playSound('wrong'); btn.classList.add('wrong','shake'); rhCombo=0; document.getElementById('combo-box').classList.add('hidden');
                    setTimeout(()=>btn.classList.remove('wrong','shake'),500);
                }
            };
            document.getElementById('options-container').appendChild(btn);
        });
    }
    function nextRhLearn() {
        if (rhDir === 'forward') { if (rhTotal + rhStep <= rhLimit) rhTotal += rhStep; else return; } 
        else { if (rhTotal - rhStep >= 0) rhTotal -= rhStep; else return; }
        updateRhDisplay();
        if ((rhDir==='forward' && rhTotal===rhLimit) || (rhDir==='backward' && rhTotal===0)) { document.getElementById('next-btn').disabled=true; playSound('milestone'); confettiCall(150); }
    }
    function updateRhDisplay() { document.getElementById('current-number').textContent = rhTotal; document.getElementById('current-number').classList.remove('pop-animation'); void document.getElementById('current-number').offsetWidth; document.getElementById('current-number').classList.add('pop-animation'); addRhHistory(rhTotal); }
    function addRhHistory(num) { let sp = document.createElement('span'); sp.className='history-item'; sp.textContent=num; document.getElementById('history-list').appendChild(sp); }
    function checkRhBadge(id) { if(!myBadges.includes(id)){ myBadges.push(id); localStorage.setItem('rhythmicBadges', JSON.stringify(myBadges)); rhSessBadges.push(id); renderBadges(); playSound('badge'); } }
    function confettiCall(cnt) { if(typeof confetti !== 'undefined') confetti({ particleCount: cnt, spread: 80, origin: { y: 0.6 }}); }

    // ====== MULTIPLICATION LOGIC ======
    let multMode = 'learn', currentMult = null, multScore = 0;
    
    window.setMultMode = function(mode) {
        playSound('click'); multMode = mode;
        document.getElementById('mult-mode-learn').classList.toggle('active', mode === 'learn');
        document.getElementById('mult-mode-game').classList.toggle('active', mode === 'game');
        if(currentMult) startMult(currentMult);
    }

    function initMult() {
        const sel = document.getElementById('mult-number-selector'); sel.innerHTML = '';
        for(let i=1; i<=10; i++) {
            let btn = document.createElement('button'); btn.className = 'num-btn'; btn.textContent = i;
            btn.onclick = () => { playSound('click'); currentMult = i; startMult(i); }; sel.appendChild(btn);
        }
        let mix = document.createElement('button'); mix.className = 'num-btn special'; mix.textContent = 'Karışık';
        mix.onclick = () => { playSound('click'); currentMult = 'mix'; startMult('mix'); }; sel.appendChild(mix);
    }

    function startMult(num) {
        document.getElementById('mult-game-area').classList.remove('hidden');
        multScore = 0; document.getElementById('mult-score').textContent = multScore;
        if(multMode === 'learn') {
            document.getElementById('mult-learn-area').classList.remove('hidden'); document.getElementById('mult-game-ui').classList.add('hidden');
            if(num === 'mix') { document.getElementById('mult-learn-area').innerHTML = '<div style="text-align:center;">Öğrenme modu için sayı seç! 😊</div>'; return; }
            let html = ''; for(let i=1; i<=10; i++) html += `<div class="table-row"><span>${num} x ${i}</span><span>= ${num*i}</span></div>`;
            document.getElementById('mult-learn-area').innerHTML = html;
        } else {
            document.getElementById('mult-learn-area').classList.add('hidden'); document.getElementById('mult-game-ui').classList.remove('hidden');
            nextMultQuestion();
        }
    }

    function nextMultQuestion() {
        let n1 = currentMult === 'mix' ? Math.floor(Math.random()*10)+1 : currentMult;
        let n2 = Math.floor(Math.random()*10)+1;
        let correct = n1 * n2;
        
        document.getElementById('mult-question').textContent = `${n1} x ${n2} = ?`;
        document.getElementById('mult-question').classList.remove('pop-animation'); void document.getElementById('mult-question').offsetWidth; document.getElementById('mult-question').classList.add('pop-animation');
        
        let opts = [correct];
        while(opts.length < 3) {
            let wrong; let r = Math.random();
            if(r < 0.3) wrong = correct + n1; else if(r < 0.6) wrong = correct - n1; else wrong = correct + Math.floor(Math.random()*5)+1;
            if(wrong > 0 && wrong !== correct && !opts.includes(wrong)) opts.push(wrong);
        }
        opts.sort(()=>Math.random()-0.5);
        
        const cont = document.getElementById('mult-options'); cont.innerHTML = '';
        opts.forEach(opt => {
            let btn = document.createElement('button'); btn.className = 'option-btn'; btn.textContent = opt;
            btn.onclick = () => {
                if(opt === correct) {
                    playSound('success'); btn.classList.add('correct'); Array.from(cont.children).forEach(b=>b.disabled=true);
                    multScore++; document.getElementById('mult-score').textContent = multScore;
                    if(multScore % 5 === 0) { confettiCall(40); playSound('milestone'); }
                    setTimeout(() => nextMultQuestion(), 800);
                } else {
                    playSound('wrong'); btn.classList.add('wrong', 'shake'); setTimeout(() => btn.classList.remove('wrong', 'shake'), 500);
                }
            }; cont.appendChild(btn);
        });
    }

    // ====== DIVISION LOGIC ======
    let divMode = 'learn', currentDiv = null, divScore = 0;
    
    window.setDivMode = function(mode) {
        playSound('click'); divMode = mode;
        document.getElementById('div-mode-learn').classList.toggle('active', mode === 'learn');
        document.getElementById('div-mode-game').classList.toggle('active', mode === 'game');
        if(currentDiv) startDiv(currentDiv);
    }

    function initDiv() {
        const sel = document.getElementById('div-number-selector'); sel.innerHTML = '';
        for(let i=2; i<=10; i++) {
            let btn = document.createElement('button'); btn.className = 'num-btn'; btn.textContent = i;
            btn.onclick = () => { playSound('click'); currentDiv = i; startDiv(i); }; sel.appendChild(btn);
        }
        let mix = document.createElement('button'); mix.className = 'num-btn special'; mix.textContent = 'Karışık';
        mix.onclick = () => { playSound('click'); currentDiv = 'mix'; startDiv('mix'); }; sel.appendChild(mix);
    }

    function startDiv(num) {
        document.getElementById('div-game-area').classList.remove('hidden');
        divScore = 0; document.getElementById('div-score').textContent = divScore;
        if(divMode === 'learn') {
            document.getElementById('div-learn-area').classList.remove('hidden'); document.getElementById('div-game-ui').classList.add('hidden');
            if(num === 'mix') { document.getElementById('div-learn-area').innerHTML = '<div style="text-align:center;">Öğrenme modu için sayı seç! 😊</div>'; return; }
            let html = ''; for(let i=1; i<=10; i++) html += `<div class="table-row"><span>${num*i} ÷ ${num}</span><span>= ${i}</span></div>`;
            document.getElementById('div-learn-area').innerHTML = html;
        } else {
            document.getElementById('div-learn-area').classList.add('hidden'); document.getElementById('div-game-ui').classList.remove('hidden');
            nextDivQuestion();
        }
    }

    function nextDivQuestion() {
        let divisor = currentDiv === 'mix' ? Math.floor(Math.random()*9)+2 : currentDiv;
        let quotient = Math.floor(Math.random()*10)+1;
        let dividend = divisor * quotient;
        
        document.getElementById('div-question').textContent = `${dividend} ÷ ${divisor} = ?`;
        document.getElementById('div-question').classList.remove('pop-animation'); void document.getElementById('div-question').offsetWidth; document.getElementById('div-question').classList.add('pop-animation');
        
        let opts = [quotient];
        while(opts.length < 3) {
            let wrong = quotient + (Math.floor(Math.random()*4)+1)*(Math.random()>0.5?1:-1);
            if(wrong > 0 && wrong !== quotient && !opts.includes(wrong)) opts.push(wrong);
        }
        opts.sort(()=>Math.random()-0.5);
        
        const cont = document.getElementById('div-options'); cont.innerHTML = '';
        opts.forEach(opt => {
            let btn = document.createElement('button'); btn.className = 'option-btn'; btn.textContent = opt;
            btn.onclick = () => {
                if(opt === quotient) {
                    playSound('success'); btn.classList.add('correct'); Array.from(cont.children).forEach(b=>b.disabled=true);
                    divScore++; document.getElementById('div-score').textContent = divScore;
                    if(divScore % 5 === 0) { confettiCall(40); playSound('milestone'); }
                    setTimeout(() => nextDivQuestion(), 800);
                } else {
                    playSound('wrong'); btn.classList.add('wrong', 'shake'); setTimeout(() => btn.classList.remove('wrong', 'shake'), 500);
                }
            }; cont.appendChild(btn);
        });
    }

    function renderBadges() {
        let bC = document.getElementById('badges-container');
        if (myBadges.length === 0) { bC.innerHTML = '<p class="no-badges">Henüz rozet kazanmadın.</p>'; return; }
        bC.innerHTML = '';
        myBadges.forEach(bId => {
            if(BADGES[bId]) {
                let div = document.createElement('div'); div.className = 'badge'; div.textContent = BADGES[bId].icon; div.setAttribute('data-tooltip', BADGES[bId].name); bC.appendChild(div);
            }
        });
    }

    initMult(); initDiv(); renderBadges();

    // ====== UNIVERSAL QUIZ ENGINE (FOR ALL NEW MATH MODULES) ======
    let currentQuizTopic = null;
    let currentQuizParent = 'screen-math';
    let quizScore = 0;

    window.setQuizMode = function(mode) {
        playSound('click');
        document.getElementById('quiz-mode-learn').classList.remove('active');
        document.getElementById('quiz-mode-game').classList.remove('active');
        document.getElementById('quiz-mode-' + mode).classList.add('active');
        
        if (mode === 'learn') {
            document.getElementById('quiz-learn-area').classList.remove('hidden');
            document.getElementById('quiz-game-ui').classList.add('hidden');
        } else {
            document.getElementById('quiz-learn-area').classList.add('hidden');
            document.getElementById('quiz-game-ui').classList.remove('hidden');
            nextQuizQuestion();
        }
    }

    window.startQuiz = function(topicId, parentScreen = 'screen-math') {
        playSound('click');
        currentQuizTopic = topicId;
        currentQuizParent = parentScreen;
        quizScore = 0;
        
        document.getElementById('quiz-score').textContent = quizScore;
        document.getElementById('quiz-back-btn').setAttribute('onclick', `showScreen('${parentScreen}')`);
        showScreen('screen-quiz');
        
        let learnArea = document.getElementById('quiz-learn-area');
        
        // Load data dynamically from CURRICULUM_DATA (in data.js)
        if (typeof CURRICULUM_DATA !== 'undefined' && CURRICULUM_DATA[topicId]) {
            document.getElementById('quiz-title').textContent = CURRICULUM_DATA[topicId].title;
            learnArea.innerHTML = CURRICULUM_DATA[topicId].summary || `<p style="text-align:center; color:#888; font-style:italic;">Bu konunun özeti hazırlanıyor...</p>`;
        } else {
            document.getElementById('quiz-title').textContent = "Bilinmeyen Konu";
            learnArea.innerHTML = `<p style="text-align:center; color:#888; font-style:italic;">Bu konu henüz eklenmedi.</p>`;
        }
        
        // Always start in learn mode
        setQuizMode('learn');
    }


    function generateDynamicMathQuestion(topic) {
        let r = Math.random;
        let randInt = (min, max) => Math.floor(r() * (max - min + 1)) + min;
        // Helper to generate distinct wrong options
        let getWrongs = (ans, type, maxOffset) => {
            let numAns = parseInt(ans);
            if (!isNaN(numAns)) {
                let w1 = numAns + randInt(1, maxOffset);
                let w2 = numAns - randInt(1, maxOffset);
                if (w2 < 0 && type !== 'allowNegative') w2 = numAns + randInt(maxOffset + 1, maxOffset + 5);
                if (w1 === w2) w1 += 1;
                return [w1.toString(), w2.toString()];
            }
            return ["Hata1", "Hata2"]; // Fallback if not a pure number
        };

        if (topic === 'math_patterns') {
            let rType = randInt(1, 4); 
            let step = randInt(2, 9);
            let isIncreasing = randInt(0, 1) === 1;
            let start = isIncreasing ? randInt(1, 20) : randInt(50, 90);
            
            let seq = [];
            let current = start;
            for(let i=0; i<6; i++) {
                seq.push(current);
                current = isIncreasing ? current + step : current - step;
            }
            
            if (rType === 1) {
                let missingIdx = randInt(1, 4);
                let answer = seq[missingIdx];
                let wrongs = getWrongs(answer, 'none', 3);
                seq[missingIdx] = "?";
                return { v: 'Örüntü', q: `Aşağıdaki sayı örüntüsünde "?" olan yere hangi sayı gelmelidir?\n${seq.join(" - ")}`, a: answer.toString(), o: wrongs };
            } else if (rType === 2) {
                let rule = isIncreasing ? `${step} artarak` : `${step} azalarak`;
                let wrongRule1 = isIncreasing ? `${step+1} artarak` : `${step-1} azalarak`;
                let wrongRule2 = !isIncreasing ? `${step} artarak` : `${step} azalarak`;
                if(wrongRule1 === wrongRule2 || wrongRule1 === rule || wrongRule2 === rule) {
                   wrongRule1 = `${step+2} artarak`; wrongRule2 = `${step+2} azalarak`;
                }
                return { v: 'Kural', q: `Aşağıda verilen sayı örüntüsünün kuralı nedir?\n${seq.join(" - ")}`, a: rule, o: [wrongRule1, wrongRule2] };
            } else if (rType === 3) {
                let breakIdx = randInt(2, 4);
                let original = seq[breakIdx];
                let brokenVal = original + randInt(1, 2) * (randInt(0,1) === 0 ? 1 : -1);
                if (brokenVal === original) brokenVal++;
                seq[breakIdx] = brokenVal;
                return { v: 'Hata', q: `Yukarıdaki örüntüde kuralı bozan sayı hangisidir?\n${seq.join(" - ")}`, a: brokenVal.toString(), o: [original.toString(), seq[breakIdx-1].toString()] };
            } else {
                let correctSeq = seq.join(" - ");
                let b1 = [...seq]; b1[2] += randInt(1,3); b1[4] -= randInt(1,3);
                let b2 = [...seq]; b2[1] -= randInt(1,3); b2[3] += randInt(1,3);
                return { v: 'Seçim', q: 'Aşağıdakilerden hangisi bir örüntü oluşturur?', a: correctSeq, o: [b1.join(" - "), b2.join(" - ")] };
            }
        } else if (topic === 'math_numbers') {
            let type = randInt(1, 4);
            if (type === 1) { // Basamak değeri
                let n = randInt(100, 999);
                let digits = n.toString().split('');
                let idx = randInt(0, 2);
                let vals = [digits[0]*100, digits[1]*10, digits[2]*1];
                let answer = vals[idx].toString();
                let o1 = digits[idx].toString();
                let o2 = (digits[idx]* (idx===0?10:100)).toString();
                if(o1===answer) o1 = (parseInt(answer)+10).toString();
                if(o2===answer || o2===o1) o2 = (parseInt(answer)+1).toString();
                return { v: n, q: `${n} sayısındaki ${digits[idx]} rakamının basamak değeri kaçtır?`, a: answer, o: [o1, o2] };
            } else if (type === 2) { // Yuvarlama
                let n = randInt(11, 98);
                if (n % 10 === 0) n += randInt(1,9); // avoid exact tens
                let rounded = Math.round(n/10)*10;
                let wrongs = getWrongs(rounded, 'none', 10);
                return { v: n, q: `${n} sayısı en yakın onluğa yuvarlandığında kaç olur?`, a: rounded.toString(), o: wrongs };
            } else if (type === 3) { // Yüzlüğe yuvarlama (3. sınıf)
                let n = randInt(101, 899);
                if (n % 100 === 0) n += randInt(1,99);
                let rounded = Math.round(n/100)*100;
                let wrongs = [(rounded - 100).toString(), (rounded + 100).toString()];
                if (wrongs[0] === "0") wrongs[0] = (rounded + 200).toString();
                return { v: n, q: `${n} sayısı en yakın yüzlüğe yuvarlandığında kaç olur?`, a: rounded.toString(), o: wrongs };
            } else { // Sıralama
                let a = randInt(100, 900), b = randInt(100, 900);
                if(a === b) b++;
                let ans = a < b ? `${a} < ${b}` : `${a} > ${b}`;
                let wrong1 = a < b ? `${a} > ${b}` : `${a} < ${b}`;
                let wrong2 = `${b} < ${a}`;
                if(wrong1===wrong2) wrong2 = `${a} = ${b}`;
                return { v: 'Sıralama', q: 'Aşağıdaki sıralamalardan hangisi doğrudur?', a: ans, o: [wrong1, wrong2] };
            }
        } else if (topic === 'math_addition') {
            let type = randInt(1, 3);
            if (type === 1) { // Normal addition
                let a = randInt(100, 400), b = randInt(100, 400);
                let ans = a + b;
                return { v: 'Toplam', q: `${a} + ${b} işleminin sonucu kaçtır?`, a: ans.toString(), o: getWrongs(ans, 'none', 20) };
            } else if (type === 2) { // Verilmeyeni bulma
                let a = randInt(100, 400), ans = randInt(500, 900);
                let b = ans - a;
                return { v: 'Toplanan', q: `${a} + ? = ${ans} işleminde verilmeyen toplanan kaçtır?`, a: b.toString(), o: getWrongs(b, 'none', 10) };
            } else { // Problem
                let a = randInt(120, 250), b = randInt(100, 150);
                let ans = a + b;
                return { v: 'Problem', q: `Bir çiftlikte ${a} koyun, ${b} inek vardır. Toplam hayvan sayısı kaçtır?`, a: ans.toString(), o: getWrongs(ans, 'none', 10) };
            }
        } else if (topic === 'subtraction') {
            let type = randInt(1, 3);
            if (type === 1) { // Normal subtraction
                let a = randInt(300, 900), b = randInt(100, a-1);
                let ans = a - b;
                return { v: 'Fark', q: `${a} - ${b} işleminin sonucu kaçtır?`, a: ans.toString(), o: getWrongs(ans, 'none', 15) };
            } else if (type === 2) { // Eksileni bulma
                let b = randInt(100, 300), ans = randInt(100, 400);
                let a = ans + b;
                return { v: 'Eksilen', q: `? - ${b} = ${ans} işleminde eksilen kaçtır?`, a: a.toString(), o: getWrongs(a, 'none', 10) };
            } else { // Çıkanı bulma
                let a = randInt(400, 800), ans = randInt(100, a-1);
                let b = a - ans;
                return { v: 'Çıkan', q: `${a} - ? = ${ans} işleminde çıkan kaçtır?`, a: b.toString(), o: getWrongs(b, 'none', 10) };
            }
        } else if (topic === 'math_length') {
            let type = randInt(1, 4);
            if (type === 1) { // m to cm
                let m = randInt(2, 9);
                return { v: 'Metre', q: `${m} metre kaç santimetredir?`, a: (m*100) + ' cm', o: [(m*10) + ' cm', (m*1000) + ' cm'] };
            } else if (type === 2) { // cm to m
                let cm = randInt(3, 9) * 100;
                return { v: 'Santimetre', q: `${cm} cm kaç metredir?`, a: (cm/100) + ' m', o: [(cm/10) + ' m', (cm/1000) + ' m'] };
            } else if (type === 3) { // m + cm 
                let m = randInt(1, 5), cm = randInt(10, 90);
                let total = m*100 + cm;
                return { v: 'Uzunluk', q: `${m} m ${cm} cm toplam kaç cm eder?`, a: total + ' cm', o: [(total-100) + ' cm', (total+10) + ' cm'] };
            } else { // Problem
                let a = randInt(12, 25), b = randInt(10, 20);
                let ans = a + b;
                return { v: 'Problem', q: `${a} cm uzunluğundaki ipe, ${b} cm daha ip eklenirse yeni boyu kaç cm olur?`, a: ans + ' cm', o: [(ans-5) + ' cm', (ans+10) + ' cm'] };
            }
        } else if (topic === 'math_perimeter_area') {
            let type = randInt(1, 3);
            if (type === 1) { // Kare çevre
                let k = randInt(4, 15);
                let ans = k*4;
                return { v: 'Kare', q: `Bir kenarı ${k} cm olan karenin çevresi kaç cm'dir?`, a: ans.toString(), o: getWrongs(ans, 'none', 4) };
            } else if (type === 2) { // Dikdörtgen çevre
                let k = randInt(3, 8), u = randInt(9, 15);
                let ans = 2*(k+u);
                return { v: 'Dikdörtgen', q: `Kısa kenarı ${k} cm, uzun kenarı ${u} cm olan dikdörtgenin çevresi kaç cm'dir?`, a: ans.toString(), o: getWrongs(ans, 'none', 4) };
            } else { // Kare çevre verilip kenar bulma
                let k = randInt(5, 12);
                let cevre = k * 4;
                return { v: 'Kenar', q: `Çevresi ${cevre} cm olan karenin bir kenarı kaç cm'dir?`, a: k.toString(), o: getWrongs(k, 'none', 2) };
            }
        } else if (topic === 'math_weight') {
            let type = randInt(1, 3);
            if (type === 1) { // kg to g
                let kg = randInt(2, 9);
                return { v: 'Kilogram', q: `${kg} kilogram kaç gramdır?`, a: (kg*1000) + ' g', o: [(kg*100) + ' g', (kg*10) + ' g'] };
            } else if (type === 2) { // Addition
                let kg1 = randInt(1, 4), g1 = randInt(200, 500);
                let ans = (kg1*1000) + g1;
                return { v: 'Tartı', q: `${kg1} kg ${g1} g, toplam kaç gramdır?`, a: ans + ' g', o: [(ans-1000) + ' g', (ans+100) + ' g'] };
            } else { // Yarım çeyrek
                let count = randInt(3, 6) * 2;
                let ans = count * 500;
                return { v: 'Yarım kg', q: `${count} tane yarım kilogram toplam kaç gram eder?`, a: ans + ' g', o: [(ans/2) + ' g', (ans*2) + ' g'] };
            }
        } else if (topic === 'math_liquid') {
            let type = randInt(1, 3);
            if (type === 1) { // L to yarım
                let L = randInt(2, 8);
                return { v: 'Litre', q: `${L} litre kaç yarım litredir?`, a: (L*2).toString(), o: [(L*4).toString(), (L).toString()] };
            } else if (type === 2) { // Çeyrek to L
                let L = randInt(2, 5);
                let c = L * 4;
                return { v: 'Çeyrek L', q: `${c} çeyrek litre kaç litre eder?`, a: L.toString(), o: [(L*2).toString(), (L+1).toString()] };
            } else { // Problem
                let cap = randInt(10, 20);
                let used = randInt(3, 8);
                let ans = cap - used;
                return { v: 'Süt', q: `${cap} litrelik sütün ${used} litresi içildi. Geriye kaç litre kaldı?`, a: ans.toString(), o: getWrongs(ans, 'none', 2) };
            }
        } else if (topic === 'money') {
            let type = randInt(1, 3);
            if (type === 1) { // Lira to Kuruş
                let lira = randInt(2, 9);
                return { v: 'Para', q: `${lira} Lira kaç kuruştur?`, a: (lira*100) + ' kr', o: [(lira*10) + ' kr', (lira*1000) + ' kr'] };
            } else if (type === 2) { // Addition
                let l1 = randInt(10, 30), l2 = randInt(15, 25);
                let ans = l1 + l2;
                return { v: 'Hesap', q: `${l1} TL ve ${l2} TL param var. Toplam param kaç TL'dir?`, a: ans + ' TL', o: getWrongs(ans, 'none', 5).map(x=>x+' TL') };
            } else { // Para üstü
                let pay = randInt(50, 100);
                // Ensure nice numbers
                pay = Math.floor(pay/10)*10;
                let cost = randInt(20, pay-10);
                let ans = pay - cost;
                return { v: 'Para Üstü', q: `Marketten ${cost} TL'lik ürün aldım ve ${pay} TL verdim. Kaç TL para üstü alırım?`, a: ans + ' TL', o: getWrongs(ans, 'none', 5).map(x=>x+' TL') };
            }
        } else if (topic === 'fractions') {
            let type = randInt(1, 3);
            if(type===1) { // Bütün yarım
                let b = randInt(2, 5);
                return { v: 'Yarım', q: `${b} bütün kaç yarım eder?`, a: (b*2).toString(), o: [(b*4).toString(), (b).toString()]};
            } else if(type===2) { // Bütün çeyrek
                let b = randInt(2, 5);
                return { v: 'Çeyrek', q: `${b} bütün kaç çeyrek eder?`, a: (b*4).toString(), o: [(b*2).toString(), (b).toString()]};
            } else { // Kesir tanımı
                let pay = randInt(1, 4), payda = randInt(pay+1, 9);
                let a1 = `${pay} pay, ${payda} payda`;
                let w1 = `${payda} pay, ${pay} payda`;
                let w2 = `${pay} pay, ${pay+1} payda`;
                return { v: `${pay}/${payda}`, q: `Yukarıdaki kesrin payı ve paydası sırasıyla kaçtır?`, a: a1, o: [w1, w2]};
            }
        } else if (topic === 'time') {
            let type = randInt(1, 3);
            if (type === 1) { // Saat to dakika
                let h = randInt(2, 5);
                return { v: 'Saat', q: `${h} saat kaç dakikadır?`, a: (h*60).toString(), o: [(h*60+30).toString(), (h*10).toString()] };
            } else if (type === 2) { // Hafta to gün
                let d = randInt(2, 5);
                return { v: 'Hafta', q: `${d} hafta kaç gündür?`, a: (d*7).toString(), o: [(d*5).toString(), (d*30).toString()] };
            } else { // Yıl to ay
                let y = randInt(2, 4);
                return { v: 'Yıl', q: `${y} yıl kaç aydır?`, a: (y*12).toString(), o: [(y*10).toString(), (y*7).toString()] };
            }
        } else if (topic === 'geometry') {
            let type = randInt(1, 3);
            let shapes = [
                {name: 'Üçgen', sides: 3, corners: 3},
                {name: 'Kare', sides: 4, corners: 4},
                {name: 'Dikdörtgen', sides: 4, corners: 4},
                {name: 'Çember', sides: 0, corners: 0}
            ];
            let shape = shapes[randInt(0, shapes.length-1)];
            if(type === 1) { // Kenar sayısı
                let ans = shape.sides;
                return { v: shape.name, q: `${shape.name} şeklinin kaç kenarı vardır?`, a: ans.toString(), o: getWrongs(ans, 'none', 2) };
            } else if (type === 2) { // Köşe sayısı
                let ans = shape.corners;
                return { v: shape.name, q: `${shape.name} şeklinin kaç köşesi vardır?`, a: ans.toString(), o: getWrongs(ans, 'none', 2) };
            } else { // 3D Shapes basics
                return { v: 'Küp', q: 'Küpün kaç yüzü vardır?', a: '6', o: ['8', '4'] };
            }
        } else if (topic === 'symmetry') {
            let type = randInt(1, 2);
            if(type === 1) {
                return { v: 'Kare', q: 'Karenin kaç tane simetri doğrusu vardır?', a: '4', o: ['2', '1'] };
            } else {
                return { v: 'Dikdörtgen', q: 'Dikdörtgenin kaç tane simetri doğrusu vardır?', a: '2', o: ['4', '1'] };
            }
        } else if (topic === 'data') {
            let type = randInt(1, 2);
            if(type === 1) {
                let count = randInt(5, 12);
                let cetele = count;
                return { v: 'Çetele', q: `Çetele tablosunda ${count} sayısı nasıl ifade edilir?`, a: `${count} çizgi`, o: [`${count+1} çizgi`, `${count-1} çizgi`] };
            } else {
                let c1=randInt(3,7), c2=randInt(2,6);
                let diff = Math.abs(c1-c2);
                if(diff === 0) diff++;
                return { v: 'Sıklık', q: `Tabloda elma sayısı ${c1}, armut sayısı ${c2}'dir. Aralarındaki fark kaçtır?`, a: diff.toString(), o: getWrongs(diff, 'none', 2) };
            }
        }
        return null; // Fallback to static
    }

    function nextQuizQuestion() {
        let visual = "", question = "", correct = "", options = [];
        let r = Math.random;

        let dynamicQ = generateDynamicMathQuestion(currentQuizTopic);
        if (dynamicQ) {
            visual = `<span style="font-size: ${dynamicQ.v && dynamicQ.v.toString().length > 5 ? '3rem' : '4rem'}">${dynamicQ.v}</span>`;
            question = dynamicQ.q; correct = dynamicQ.a; options = [correct, ...dynamicQ.o];
        } else if (typeof CURRICULUM_DATA !== 'undefined' && CURRICULUM_DATA[currentQuizTopic] && CURRICULUM_DATA[currentQuizTopic].questions) {
            let qArray = CURRICULUM_DATA[currentQuizTopic].questions;
            let qs = qArray[Math.floor(r() * qArray.length)];
            visual = `<span style="font-size: ${qs.v && qs.v.toString().length > 5 ? '3rem' : '4rem'}">${qs.v}</span>`;
            question = qs.q; correct = qs.a; options = [correct, ...qs.o];
        } else {
            visual = "❓";
            question = "Soru bulunamadı!";
            correct = "Tamam";
            options = ["Tamam", "Hata", "Geri"];
        }



        document.getElementById('quiz-visual').innerHTML = visual;
        document.getElementById('quiz-visual').classList.remove('pop-animation');
        void document.getElementById('quiz-visual').offsetWidth;
        document.getElementById('quiz-visual').classList.add('pop-animation');
        
        document.getElementById('quiz-question').textContent = question;

        // Shuffle options and take first 3 unique
        let uniqueOpts = Array.from(new Set(options));
        uniqueOpts.sort(() => r() - 0.5);
        uniqueOpts = uniqueOpts.slice(0, 3);
        if(!uniqueOpts.includes(correct)) uniqueOpts[0] = correct; // Ensure correct is in there
        uniqueOpts.sort(() => r() - 0.5); // Shuffle again

        const cont = document.getElementById('quiz-options');
        cont.innerHTML = '';
        uniqueOpts.forEach(opt => {
            let btn = document.createElement('button'); 
            btn.className = 'option-btn'; 
            btn.style.width = 'auto'; 
            btn.style.padding = '0 20px';
            btn.style.fontSize = opt.length > 10 ? '1.2rem' : '1.8rem';
            btn.textContent = opt;
            
            btn.onclick = () => {
                if(opt === correct) {
                    playSound('success'); btn.classList.add('correct'); 
                    Array.from(cont.children).forEach(b => b.disabled = true);
                    quizScore += 10; 
                    document.getElementById('quiz-score').textContent = quizScore;
                    if(quizScore % 50 === 0) { confettiCall(40); playSound('milestone'); }
                    setTimeout(() => nextQuizQuestion(), 1000);
                } else {
                    playSound('wrong'); btn.classList.add('wrong', 'shake'); 
                    setTimeout(() => btn.classList.remove('wrong', 'shake'), 500);
                }
            };
            cont.appendChild(btn);
        });
    }

});
