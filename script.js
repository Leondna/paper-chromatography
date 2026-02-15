
(() => {
  const canvas = document.getElementById("paperCanvas");
  const ctx = canvas.getContext("2d");

  const statusText = document.getElementById("statusText");
  const btnReset = document.getElementById("btnReset");
  const btnHelp = document.getElementById("btnHelp");
  const btnAssessment = document.getElementById("btnAssessment");
  const btnPour = document.getElementById("btnPour");
  const btnPlacePaper = document.getElementById("btnPlacePaper");
  const btnRun = document.getElementById("btnRun");
  const btnMeasure = document.getElementById("btnMeasure");
  const btnCompare = document.getElementById("btnCompare");

  const water = document.getElementById("water");
  const waterFill = document.getElementById("waterFill");
  const depthLabel = document.getElementById("depthLabel");
  const basin = document.getElementById("basin");

  const helpModal = document.getElementById("helpModal");
  const btnCloseHelp = document.getElementById("btnCloseHelp");
  const compareModal = document.getElementById("compareModal");
  const btnCloseCompare = document.getElementById("btnCloseCompare");
  const compareGrid = document.getElementById("compareGrid");

  const assessmentModal = document.getElementById("assessmentModal");
  const btnCloseAssessment = document.getElementById("btnCloseAssessment");
  const btnCheck = document.getElementById("btnCheck");
  const btnResetFromAssess = document.getElementById("btnResetFromAssess");
  const answerBox = document.getElementById("answerBox");
  const feedback = document.getElementById("feedback");
  const assessImg = document.getElementById("assessImg");

  const measureCells = [...document.querySelectorAll(".mCell")];

  const lanes = ["W","X","Y","Z","F"];

  const W = canvas.width;
  const H = canvas.height;

  const paper = {
    x: 60,
    y: 30,
    w: W - 120,
    h: H - 60,
    marginTop: 26,
    marginBottom: 28,
    marginSide: 36
  };

  const startLineY = paper.y + paper.h - 90;
  const PX_PER_CM = 40;

  const TARGET_CM = 2.0;
  const MAX_CM = 6.0;

  const BASIN_INNER_HEIGHT_PX = 520;

  const dyeProfiles = {
    W: [{ rf: 0.30, color: "#ef4444" }, { rf: 0.62, color: "#3b82f6" }],
    X: [{ rf: 0.40, color: "#fbbf24" }, { rf: 0.70, color: "#22c55e" }],
    Y: [{ rf: 0.52, color: "#a855f7" }],
    Z: [{ rf: 0.22, color: "#fb7185" }, { rf: 0.82, color: "#06b6d4" }],
    F: [{ rf: 0.40, color: "#fbbf24" }, { rf: 0.70, color: "#22c55e" }]
  };

  function laneX(i){
    const innerW = paper.w - 2*paper.marginSide;
    return paper.x + paper.marginSide + innerW * (i + 0.5) / lanes.length;
  }
  const cross = {};
  lanes.forEach((lane, i) => {
    cross[lane] = { x: laneX(i), y: startLineY };
  });

  const state = {
    waterCm: 0,
    paperPlaced: false,
    running: false,
    finished: false,
    measureMode: false,
    spotIntensity: { W:0, X:0, Y:0, Z:0, F:0 },
    seeded: { W:false, X:false, Y:false, Z:false, F:false },
    t: 0,
    solventFrontY: startLineY,
    measurePointA: null,
    measurePointLane: null
  };

  function clear(){ ctx.clearRect(0,0,W,H); }

  function drawPaper(){
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.03)";
    ctx.fillRect(paper.x, paper.y, paper.w, paper.h);
    ctx.restore();
  }

  function drawRuler(){
    const x = paper.x + 12;
    const y0 = paper.y + paper.marginTop;
    const y1 = paper.y + paper.h - paper.marginBottom;
    const totalCm = Math.floor((y1 - y0) / PX_PER_CM);
    ctx.save();
    ctx.strokeStyle = "rgba(31,41,55,0.55)";
    ctx.fillStyle = "rgba(31,41,55,0.65)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y1);
    ctx.stroke();

    for(let cm=0; cm<=totalCm; cm++){
      const y = y1 - cm*PX_PER_CM;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (cm%5===0 ? 18 : 10), y);
      ctx.stroke();

      if(cm%2===0){
        ctx.font = "12px ui-sans-serif, system-ui";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(cm + " cm", x + 22, y);
      }
    }

    ctx.font = "12px ui-sans-serif, system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("Ruler", x - 2, paper.y + 6);
    ctx.restore();
  }

  function drawStartLine(){
    ctx.save();
    ctx.strokeStyle = "rgba(31,41,55,0.75)";
    ctx.setLineDash([6,5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(paper.x + paper.marginSide, startLineY);
    ctx.lineTo(paper.x + paper.w - paper.marginSide, startLineY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(31,41,55,0.8)";
    ctx.font = "bold 12px ui-sans-serif, system-ui";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("Start line (pencil)", paper.x + paper.w - paper.marginSide, startLineY - 6);
    ctx.restore();
  }

  function drawLaneLabels(){
    ctx.save();
    ctx.fillStyle = "rgba(31,41,55,0.85)";
    ctx.font = "bold 14px ui-sans-serif, system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    lanes.forEach((lane, i) => {
      ctx.fillText(lane, laneX(i), paper.y + 10);
    });
    ctx.restore();
  }

  function drawCrosses(){
    ctx.save();
    lanes.forEach(lane => {
      const c = cross[lane];
      ctx.strokeStyle = lane === "F" ? "rgba(14,116,144,0.9)" : "rgba(31,41,55,0.75)";
      ctx.lineWidth = 2;
      const s = 10;
      ctx.beginPath();
      ctx.moveTo(c.x - s, c.y);
      ctx.lineTo(c.x + s, c.y);
      ctx.moveTo(c.x, c.y - s);
      ctx.lineTo(c.x, c.y + s);
      ctx.stroke();

      ctx.strokeStyle = "rgba(31,41,55,0.18)";
      ctx.beginPath();
      ctx.arc(c.x, c.y, 14, 0, Math.PI*2);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawSeedSpots(){
    lanes.forEach(lane => {
      const c = cross[lane];
      const inten = state.spotIntensity[lane];
      if(inten <= 0) return;
      const r = 3 + 7*inten;
      ctx.save();
      ctx.fillStyle = `rgba(17,24,39,${(0.35 + 0.45*inten).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawSolventFront(){
    if(!state.running && !state.finished) return;
    const y = state.solventFrontY;
    ctx.save();
    ctx.strokeStyle = "rgba(14,116,144,0.85)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8,6]);
    ctx.beginPath();
    ctx.moveTo(paper.x + paper.marginSide, y);
    ctx.lineTo(paper.x + paper.w - paper.marginSide, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(14,116,144,0.9)";
    ctx.font = "bold 12px ui-sans-serif, system-ui";
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText("Solvent front", paper.x + paper.w - paper.marginSide, y + 6);
    ctx.restore();
  }

  function drawSeparatedSpots(){
    if(!state.running && !state.finished) return;
    const maxTravel = startLineY - state.solventFrontY;

    lanes.forEach(lane => {
      const c = cross[lane];
      const inten = state.spotIntensity[lane];
      if(inten < 0.25) return;

      dyeProfiles[lane].forEach(comp => {
        const y = startLineY - comp.rf * maxTravel;
        const r = 6 + 2*Math.min(1, inten);
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = comp.color;
        ctx.beginPath();
        ctx.arc(c.x, y, r, 0, Math.PI*2);
        ctx.fill();

        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.arc(c.x, y, r+6, 0, Math.PI*2);
        ctx.fill();
        ctx.restore();
      });
    });
  }

  function drawMeasureOverlay(){
    if(!state.measureMode) return;
    ctx.save();
    ctx.fillStyle = "rgba(17,24,39,0.78)";
    ctx.font = "12px ui-sans-serif, system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("Measure mode: click start line, then click a spot.", paper.x + 10, paper.y + paper.h - 24);

    if(state.measurePointA){
      const {x,y} = state.measurePointA;
      ctx.strokeStyle = "rgba(167,139,250,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x-10,y); ctx.lineTo(x+10,y);
      ctx.moveTo(x,y-10); ctx.lineTo(x,y+10);
      ctx.stroke();
    }
    ctx.restore();
  }

  function render(){
    clear();
    drawPaper();
    drawRuler();
    drawLaneLabels();
    drawStartLine();
    drawCrosses();
    drawSeedSpots();
    drawSolventFront();
    drawSeparatedSpots();
    drawMeasureOverlay();
  }

  function setStatus(msg){ statusText.textContent = msg; }
  function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }

  function canvasPointFromEvent(ev){
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  function nearestLaneAtX(x){
    let best = null, dBest = Infinity;
    lanes.forEach((lane,i)=>{
      const dx = Math.abs(x - laneX(i));
      if(dx < dBest){ dBest = dx; best = lane; }
    });
    return best;
  }

  function isNearCross(pt, lane){
    const c = cross[lane];
    return Math.hypot(pt.x - c.x, pt.y - c.y) <= 18;
  }

  function isNearStartLine(pt){
    return Math.abs(pt.y - startLineY) <= 14 && pt.x >= paper.x && pt.x <= paper.x + paper.w;
  }

  function isSpotClick(pt){
    if(!state.finished) return null;
    const lane = nearestLaneAtX(pt.x);
    if(!lane) return null;
    if(state.spotIntensity[lane] < 0.25) return null;

    const maxTravel = startLineY - state.solventFrontY;
    for(const comp of dyeProfiles[lane]){
      const y = startLineY - comp.rf * maxTravel;
      if(Math.hypot(pt.x - cross[lane].x, pt.y - y) <= 14){
        return { lane, spotY: y };
      }
    }
    return null;
  }

  function setupBottles(){
    const bottles = [...document.querySelectorAll(".bottle")];

    bottles.forEach(b => {
      b.addEventListener("dragstart", (ev) => {
        ev.dataTransfer.setData("text/plain", b.dataset.dye);
        ev.dataTransfer.effectAllowed = "move";
      });

      b.addEventListener("keydown", (ev) => {
        if(ev.key === "Enter" || ev.key === " "){
          ev.preventDefault();
          selectedDye = b.dataset.dye;
          setStatus(`Selected ${selectedDye}. Click its cross on the start line to add a spot.`);
        }
      });
    });

    canvas.addEventListener("dragover", (ev) => {
      ev.preventDefault();
      ev.dataTransfer.dropEffect = "move";
    });

    canvas.addEventListener("drop", (ev) => {
      ev.preventDefault();
      if(state.running) return;
      const dye = ev.dataTransfer.getData("text/plain");
      if(!dye) return;
      const pt = canvasPointFromEvent(ev);
      const lane = nearestLaneAtX(pt.x);
      if(lane && isNearCross(pt, lane) && lane === dye){
        seedLane(lane);
        setStatus(`Added ${lane} to its cross. Tap the cross a few times to darken the spot.`);
      } else {
        setStatus(`Place ${dye} on its own cross (same letter).`);
      }
    });
  }

  let selectedDye = null;

  function seedLane(lane){
    state.seeded[lane] = true;
    state.spotIntensity[lane] = Math.max(state.spotIntensity[lane], 0.18);
    render();
    maybeEnableRun();
  }

  canvas.addEventListener("click", (ev) => {
    const pt = canvasPointFromEvent(ev);

    if(state.measureMode){
      handleMeasureClick(pt);
      return;
    }
    if(state.running) return;

    const lane = nearestLaneAtX(pt.x);
    if(!lane) return;

    if(isNearCross(pt, lane)){
      if(selectedDye && selectedDye !== lane){
        setStatus(`Selected ${selectedDye}, but you clicked ${lane}. Click the ${selectedDye} cross.`);
        return;
      }
      if(selectedDye && selectedDye === lane){
        state.seeded[lane] = true;
      }
      if(!state.seeded[lane]){
        setStatus(`Drag bottle ${lane} onto this cross first.`);
        return;
      }
      state.spotIntensity[lane] = clamp(state.spotIntensity[lane] + 0.12, 0, 1);
      render();
      maybeEnableRun();

      if(state.spotIntensity[lane] >= 0.75){
        setStatus(`${lane} spot is dark enough. Repeat for other lanes.`);
      } else {
        setStatus(`Darkening ${lane}… tap a few more times to make a strong spot.`);
      }
    }
  });

  function maybeEnableRun(){
    const readySpots = lanes.every(l => state.spotIntensity[l] >= 0.40);
    const can = readySpots && state.waterCm >= TARGET_CM - 1e-6 && state.paperPlaced && !state.running && !state.finished;
    btnRun.disabled = !can;
    btnCompare.disabled = !state.finished;
  }

  function updateWaterUI(){
    state.waterCm = clamp(state.waterCm, 0, MAX_CM);
    depthLabel.textContent = state.waterCm.toFixed(1) + " cm";
    waterFill.style.width = ((state.waterCm / MAX_CM) * 100).toFixed(1) + "%";

    const px = (state.waterCm / MAX_CM) * BASIN_INNER_HEIGHT_PX;
    water.style.height = Math.max(0, px) + "px";
  }

  function pourToTarget(){
    if(state.running) return;
    const start = state.waterCm;
    const target = TARGET_CM;
    const duration = 900;
    const t0 = performance.now();

    function step(now){
      const p = clamp((now - t0) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - p, 2.2);
      state.waterCm = start + (target - start) * eased;
      updateWaterUI();
      if(p < 1){
        requestAnimationFrame(step);
      } else {
        state.waterCm = target;
        updateWaterUI();
        setStatus("Water filled to 2.0 cm (auto‑stopped).");
        maybeEnableRun();
      }
    }
    requestAnimationFrame(step);
  }

  function placePaper(){
    if(state.running) return;
    if(state.waterCm < TARGET_CM - 0.01){
      setStatus("Fill water to 2.0 cm first.");
      return;
    }
    state.paperPlaced = true;
    setStatus("Paper placed. Start line is above the water. Ready to run time‑lapse.");
    maybeEnableRun();
  }

  let rafId = null;

  function runExperiment(){
    if(state.running || state.finished) return;

    const readySpots = lanes.every(l => state.spotIntensity[l] >= 0.40);
    if(!readySpots){
      setStatus("Make each start spot darker (tap crosses) before running.");
      return;
    }
    if(state.waterCm < TARGET_CM - 0.01){
      setStatus("Fill water to 2.0 cm first.");
      return;
    }
    if(!state.paperPlaced){
      setStatus("Place the paper in the basin first.");
      return;
    }

    state.running = true;
    state.finished = false;
    state.t = 0;
    state.solventFrontY = startLineY;

    btnRun.disabled = true;
    btnCompare.disabled = true;

    setStatus("Time‑lapse running… watch the solvent front move up continuously.");

    const travelMax = (startLineY - (paper.y + paper.marginTop + 42));
    const duration = 4200;
    const t0 = performance.now();

    function step(now){
      const p = clamp((now - t0) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - p, 2.0);

      state.t = eased;
      state.solventFrontY = startLineY - travelMax * eased;

      render();

      if(p < 1){
        rafId = requestAnimationFrame(step);
      } else {
        state.running = false;
        state.finished = true;
        setStatus("Run complete. Compare lanes and identify which toxic dye matches F.");
        btnCompare.disabled = false;
        btnRun.disabled = true;
        render();
        updateAssessmentImage();
      }
    }
    rafId = requestAnimationFrame(step);
  }

  function setMeasureMode(on){
    state.measureMode = on;
    state.measurePointA = null;
    state.measurePointLane = null;
    btnMeasure.classList.toggle("btnPrimary", on);
    setStatus(on ? "Measure mode ON: click the start line, then click a spot." : "Measure mode OFF.");
    render();
  }

  function handleMeasureClick(pt){
    if(!state.finished){
      setStatus("Run the time‑lapse first. Then measure the separated spots.");
      return;
    }

    if(!state.measurePointA){
      if(!isNearStartLine(pt)){
        setStatus("First click: choose a point on the start line.");
        return;
      }
      const lane = nearestLaneAtX(pt.x);
      state.measurePointA = { x: cross[lane].x, y: startLineY };
      state.measurePointLane = lane;
      setStatus(`Start line set for lane ${lane}. Now click a spot in the same lane.`);
      render();
      return;
    }

    const spot = isSpotClick(pt);
    if(!spot){
      setStatus("Second click: click directly on a coloured spot.");
      return;
    }
    if(spot.lane !== state.measurePointLane){
      setStatus(`Measure within one lane. You selected start line for ${state.measurePointLane}, but clicked a spot in ${spot.lane}.`);
      return;
    }

    const distCm = Math.abs(startLineY - spot.spotY) / PX_PER_CM;

    const cell = measureCells.find(c => c.dataset.lane === spot.lane);
    if(cell){
      cell.textContent = (cell.textContent.trim() === "—") ? distCm.toFixed(1) : (cell.textContent.trim() + ", " + distCm.toFixed(1));
    }

    setStatus(`Measured ${spot.lane} spot: ${distCm.toFixed(1)} cm from start line.`);
    state.measurePointA = null;
    state.measurePointLane = null;
    render();
  }

  function createMiniChromatogram(lane){
    const wrap = document.createElement("div");
    wrap.className = "miniCard";

    const title = document.createElement("div");
    title.className = "miniTitle";
    title.innerHTML = `<span>Lane ${lane}</span><span class="muted">${lane === "F" ? "unknown" : "toxic"}</span>`;
    wrap.appendChild(title);

    const mini = document.createElement("canvas");
    mini.width = 260;
    mini.height = 360;
    mini.className = "miniCanvas";
    wrap.appendChild(mini);

    const mctx = mini.getContext("2d");
    const pw = mini.width, ph = mini.height;

    mctx.fillStyle = "#f6f3e7";
    mctx.fillRect(0,0,pw,ph);
    mctx.fillStyle = "rgba(0,0,0,0.03)";
    mctx.fillRect(10,10,pw-20,ph-20);

    const sY = ph - 72;
    mctx.strokeStyle = "rgba(31,41,55,0.75)";
    mctx.setLineDash([6,5]);
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.moveTo(24, sY);
    mctx.lineTo(pw-24, sY);
    mctx.stroke();
    mctx.setLineDash([]);

    const travelMax = (startLineY - (paper.y + paper.marginTop + 42));
    const frontY = sY - (travelMax * state.t) * (ph/(H));
    mctx.strokeStyle = "rgba(14,116,144,0.85)";
    mctx.setLineDash([8,6]);
    mctx.beginPath();
    mctx.moveTo(24, frontY);
    mctx.lineTo(pw-24, frontY);
    mctx.stroke();
    mctx.setLineDash([]);

    const inten = state.spotIntensity[lane];
    const maxTravel = (sY - frontY);
    const x = pw/2;

    if(inten >= 0.25){
      dyeProfiles[lane].forEach(comp => {
        const y = sY - comp.rf * maxTravel;
        mctx.globalAlpha = 0.92;
        mctx.fillStyle = comp.color;
        mctx.beginPath();
        mctx.arc(x, y, 9, 0, Math.PI*2);
        mctx.fill();

        mctx.globalAlpha = 0.18;
        mctx.beginPath();
        mctx.arc(x, y, 15, 0, Math.PI*2);
        mctx.fill();
        mctx.globalAlpha = 1;
      });
    }

    mctx.fillStyle = "rgba(31,41,55,0.65)";
    mctx.font = "12px ui-sans-serif, system-ui";
    mctx.textAlign = "left";
    mctx.textBaseline = "top";
    mctx.fillText("Start", 24, sY + 8);
    mctx.fillText("Front", 24, frontY - 18);

    return wrap;
  }

  function openCompare(){
    if(!state.finished) return;
    compareGrid.innerHTML = "";
    lanes.forEach(l => compareGrid.appendChild(createMiniChromatogram(l)));
    compareModal.classList.remove("hidden");
  }

  function updateAssessmentImage(){
    try{ assessImg.src = canvas.toDataURL("image/png"); } catch(e) {}
  }

  function openAssessment(){
    updateAssessmentImage();
    feedback.className = "feedback";
    feedback.textContent = "Enter W, X, Y or Z and click Check.";
    answerBox.value = "";
    assessmentModal.classList.remove("hidden");
    answerBox.focus();
  }

  function checkAnswer(){
    const ans = (answerBox.value || "").trim().toUpperCase();
    if(!ans || !"WXYZ".includes(ans)){
      feedback.className = "feedback bad";
      feedback.textContent = "Enter one letter: W, X, Y or Z.";
      return;
    }
    const correct = "X";
    if(ans === correct){
      feedback.className = "feedback ok";
      feedback.textContent = "Correct. F has the same spot positions (same components) as toxic dye X, so F contains dye X (or the same dyes).";
    } else {
      feedback.className = "feedback bad";
      feedback.textContent = "Not quite. Compare the heights of the spots in F with W, X, Y, and Z. The pattern in F matches dye X (two spots at the same positions).";
    }
  }

  function resetAll(){
    if(rafId) cancelAnimationFrame(rafId);

    state.waterCm = 0;
    state.paperPlaced = false;
    state.running = false;
    state.finished = false;
    state.measureMode = false;
    state.t = 0;
    state.solventFrontY = startLineY;
    state.measurePointA = null;
    state.measurePointLane = null;

    lanes.forEach(l => {
      state.spotIntensity[l] = 0;
      state.seeded[l] = false;
    });

    updateWaterUI();
    render();

    btnRun.disabled = true;
    btnCompare.disabled = true;
    btnMeasure.classList.remove("btnPrimary");

    measureCells.forEach(c => c.textContent = "—");
    document.querySelectorAll(".noteCell").forEach(td => td.textContent = "");

    selectedDye = null;
    setStatus("Drag bottles to the crosses on the start line.");
  }

  btnReset.addEventListener("click", resetAll);

  btnHelp.addEventListener("click", () => helpModal.classList.remove("hidden"));
  btnCloseHelp.addEventListener("click", () => helpModal.classList.add("hidden"));
  helpModal.addEventListener("click", (e) => { if(e.target === helpModal) helpModal.classList.add("hidden"); });

  btnPour.addEventListener("click", pourToTarget);
  btnPlacePaper.addEventListener("click", placePaper);
  btnRun.addEventListener("click", runExperiment);

  btnMeasure.addEventListener("click", () => setMeasureMode(!state.measureMode));

  btnCompare.addEventListener("click", openCompare);
  btnCloseCompare.addEventListener("click", () => compareModal.classList.add("hidden"));
  compareModal.addEventListener("click", (e) => { if(e.target === compareModal) compareModal.classList.add("hidden"); });

  btnAssessment.addEventListener("click", openAssessment);
  btnCloseAssessment.addEventListener("click", () => assessmentModal.classList.add("hidden"));
  assessmentModal.addEventListener("click", (e) => { if(e.target === assessmentModal) assessmentModal.classList.add("hidden"); });

  btnCheck.addEventListener("click", checkAnswer);
  answerBox.addEventListener("keydown", (e) => { if(e.key === "Enter") checkAnswer(); });

  btnResetFromAssess.addEventListener("click", () => { assessmentModal.classList.add("hidden"); resetAll(); });

  basin.addEventListener("dragover", (ev) => ev.preventDefault());
  basin.addEventListener("drop", (ev) => ev.preventDefault());

  setupBottles();
  updateWaterUI();
  render();
  resetAll();
})();
