/* Waste Warrior: Clean Freetown — Vanilla JS prototype
   Core spec implemented:
   - Screen flow + slide transitions
   - Global state object (G)
   - Map hub, 8 blocks × 3 zones (24 zones)
   - 5 game modes: Quiz Battle, Scenario, Speed Sort, True/False, Mayor Feedback
   - Hearts (start 5 per zone), XP (+10 per correct), Points (zone score), Stars (1–3)
   - Three phase checkpoints at 12 / 18 / 24 zones
   - Web Audio API synth SFX (initialises on first interaction)
*/

(function(){
  "use strict";

  // ----------------------------
  // Global state (prototype = in-memory)
  // ----------------------------
  const G = {
    user: { name: "", phone: "" },
    xp: 0,
    points: 0,
    bestStreak: 0,
    streak: 0,
    monstersSlain: 0,
    zonesCleared: new Set(),     // "b1z1" etc
    blockCleared: new Set(),     // "b1" etc (boss defeated)
    zoneScores: new Map(),       // key => {stars, score, timeSpent, mode}
    badges: new Set(),
    wheelSpins: new Set(),       // blockId => spun
    feedback: [],
    phaseResults: { 1: null, 2: null, 3: null },
    active: {
      blockId: null,
      zoneId: null,
      mode: null,
      hearts: 5,
      startedAt: 0,
      quiz: null,
      sort: null,
      tf: null,
      scenario: null,
    }
  };

  // ----------------------------
  // Config: Regions, blocks, zones, content
  // ----------------------------
  const REGIONS = [
    { id: "east1", name: "East 1: Freetown", area: "Kissy, Wellington", color: "var(--secondary)", blocks: [1,2] },
    { id: "east2", name: "East 2: Freetown", area: "Cline Town, Mabella", color: "var(--gold)", blocks: [3,4] },
    { id: "central", name: "Central: Freetown", area: "PZ, State House", color: "var(--purple)", blocks: [5,6] },
    { id: "west", name: "West: Freetown", area: "Aberdeen, Lumley", color: "var(--sky)", blocks: [7,8] },
  ];

  const THEMES = [
    { blockId: 1, theme: "Behavioural Change" },
    { blockId: 2, theme: "Waste Collection" },
    { blockId: 3, theme: "Pick-up & Transfer" },
    { blockId: 4, theme: "Sorting & Disposal" },
    { blockId: 5, theme: "Organic Recycling" },
    { blockId: 6, theme: "Plastic Recycling" },
    { blockId: 7, theme: "SCS & Digital" },
    { blockId: 8, theme: "Be The Mayor" },
  ];

  const BLOCKS = [
    {
      id: 1,
      title: "The Awakening",
      theme: "Behavioural Change",
      zones: [
        { id: 1, title: "Open Your Eyes", type: "quiz", boss: false, monster: { name: "Litter Imp", emoji: "🗑️👺", hp: 3 }, questions: [
          q("Which disease can spread when waste blocks drains and water becomes dirty?", ["Cholera","Asthma","Diabetes","Migraine"], 0, "Blocked drains can contaminate water and increase cholera risk."),
          q("Burning waste in the open is dangerous mainly because it…", ["Creates toxic smoke","Makes waste disappear safely","Improves air quality","Stops mosquitoes instantly"], 0, "Open burning releases harmful smoke and chemicals."),
          q("In Freetown, a large share of household waste is…", ["Organic (food & plant waste)","Only metal","Only glass","Only paper"], 0, "Organic waste is often the largest fraction in many cities."),
        ]},
        { id: 2, title: "Your Choice", type: "scenario", boss: false, scenario: scenario(
          "Your neighbour dumps waste into a gutter near your home. The rain is coming. What should you do?",
          [
            { t: "Ignore it. It’s not your problem.", ok:false, why:"Blocked gutters can cause flooding and disease." },
            { t: "Politely explain the risk and ask them to use the right bin/collection.", ok:true, why:"Community action + education changes behaviour." },
            { t: "Dump your own waste there too.", ok:false, why:"This makes the problem worse." },
            { t: "Burn the waste in the gutter.", ok:false, why:"Open burning harms health." }
          ]
        )},
        { id: 3, title: "BOSS: Apathy Monster", type: "quiz", boss: true, monster: { name: "Apathy Monster", emoji: "😴👹", hp: 5 }, questions: [
          q("Why is proper waste management important?", ["It protects health & environment","It increases litter","It blocks drains","It spreads disease"], 0, "Managing waste well protects people and the city."),
          q("Which is a community responsibility?", ["Keep surroundings clean","Throw waste anywhere","Block drains","Burn plastics"], 0, "Clean surroundings reduce pests and disease."),
          q("Which mosquito-borne disease can increase near stagnant water and waste?", ["Malaria","Typhoid","Broken bones","Flu"], 0, "Stagnant water helps mosquitoes breed."),
          q("Best first step to reduce waste problems is…", ["Change daily habits","Wait for someone else","Hide waste","Dump at night"], 0, "Behaviour change is the foundation."),
          q("Waste left in streets can lead to…", ["Flooding & disease","Cleaner beaches","More jobs instantly","Better air"], 0, "Blocked drains cause flooding; waste spreads germs.")
        ]},
      ]
    },
    {
      id: 2,
      title: "Collection Day",
      theme: "Waste Collection",
      zones: [
        { id: 4, title: "Know Collection", type: "quiz", boss: false, monster: { name: "Schedule Goblin", emoji: "📅👺", hp: 3 }, questions: [
          q("Which is a common collection method in cities?", ["Door-to-door pickup","Throwing into the sea","Burning in streets","Hiding in bushes"], 0, "Door-to-door collection helps manage waste safely."),
          q("Fees for collection often depend on…", ["Frequency and bin size","Your favourite colour","How loud you shout","The moon phase"], 0, "Fees typically relate to service level and container size."),
          q("Using registered providers is important because…", ["They follow rules & proper disposal","They dump anywhere","They hide waste","They avoid collection"], 0, "Registered providers are accountable.")
        ]},
        { id: 5, title: "FCC Laws", type: "tf", boss: false, tf: tfPack([
          tf("Illegal dumping can lead to penalties.", true, "Dumping is punishable under bye-laws."),
          tf("Open burning of waste is always safe.", false, "Burning can release toxic smoke."),
          tf("Using official collection services reduces health risks.", true, "Safer disposal reduces disease risks.")
        ])},
        { id: 6, title: "BOSS: Dump Fiend", type: "quiz", boss: true, monster: { name: "Dump Fiend", emoji: "🚯👹", hp: 5 }, questions: [
          q("Best place for household waste is…", ["A bin for collection","A gutter","The beach","Under the bed"], 0, "Use a bin and official collection."),
          q("Why keep waste in bins with lids?", ["Reduces pests & smell","Makes it heavier","Attracts flies","Blocks airflow"], 0, "Lids help prevent pests."),
          q("If you miss collection day, you should…", ["Store waste safely until next pickup","Dump at night","Burn it","Throw in drainage"], 0, "Store safely and follow schedule."),
          q("Paying through official channels helps because…", ["It supports proper services","It guarantees no rules","It increases litter","It removes accountability"], 0, "Official payment supports accountable services."),
          q("Street litter can end up in the ocean. True?", ["Yes","No","Only metal","Only glass"], 0, "Trash flows through drains to rivers/ocean.")
        ]},
      ]
    },
    {
      id: 3,
      title: "On The Move",
      theme: "Pick-up & Transfer",
      zones: [
        { id: 7, title: "Track Pick-up", type: "quiz", boss: false, monster: { name: "Transit Gremlin", emoji: "🚚👺", hp: 3 }, questions: [
          q("A transfer station is used to…", ["Move waste from small trucks to bigger transport","Turn waste into gold","Hide waste","Burn waste"], 0, "Transfer stations improve transport efficiency."),
          q("If you see missed pickup, you should…", ["Report it through official channels","Dump waste in river","Do nothing forever","Hide waste"], 0, "Reporting helps fix service issues."),
          q("Why keep waste off the road?", ["Prevents flooding & accidents","Makes city smell better instantly","Attracts pests","Blocks sidewalks"], 0, "Waste can cause hazards and block drains.")
        ]},
        { id: 8, title: "Report Issue", type: "chat", boss: false },
        { id: 9, title: "BOSS: Transit Terror", type: "quiz", boss: true, monster: { name: "Transit Terror", emoji: "🛻👹", hp: 5 }, questions: [
          q("Moving waste quickly to proper sites helps because…", ["It reduces dumping & overflow","It increases litter","It blocks drains","It spreads pests"], 0, "Efficient logistics reduce overflow."),
          q("A good complaint report should include…", ["Location + issue details","Only anger","No facts","Random emojis"], 0, "Details help teams act."),
          q("Transfer stations help cities by…", ["Reducing long trips for small trucks","Creating more litter","Stopping all waste","Removing need for bins"], 0, "They improve efficiency."),
          q("Best approach when you see illegal dumping is…", ["Report + discourage safely","Join them","Celebrate it","Post rumors only"], 0, "Report and promote lawful disposal."),
          q("Waste transport should be…", ["Covered/secured","Open and flying out","Dropped on roads","Done only at night"], 0, "Securing loads prevents litter.")
        ]},
      ]
    },
    {
      id: 4,
      title: "Sort It Out",
      theme: "Sorting & Disposal",
      zones: [
        { id: 10, title: "Bin Master", type: "sort", boss: false, sort: sortPack([
          item("🍌","Banana peel","organic"),
          item("🧴","Plastic bottle","recyclable"),
          item("🔋","Battery","hazardous"),
          item("📰","Newspaper","recyclable"),
          item("🧃","Juice carton","recyclable"),
          item("🧻","Used tissue","general"),
          item("🎨","Paint can","hazardous"),
          item("🥬","Vegetable scraps","organic"),
        ])},
        { id: 11, title: "Why Sort?", type: "quiz", boss: false, monster: { name: "Bin Trickster", emoji: "🧺👺", hp: 3 }, questions: [
          q("Sorting waste helps because it…", ["Makes recycling & composting easier","Creates more trash","Blocks drains","Stops collection"], 0, "Sorted waste can be processed properly."),
          q("Hazardous waste includes…", ["Batteries and chemicals","Banana peels","Leaves","Bread"], 0, "Batteries/chemicals can be dangerous."),
          q("Some plastics can take a very long time to break down. True?", ["Yes","No","Only paper","Only food"], 0, "Many plastics persist for decades or longer.")
        ]},
        { id: 12, title: "BOSS: Landfill Horror", type: "quiz", boss: true, monster: { name: "Landfill Horror", emoji: "🕳️👹", hp: 5 }, questions: [
          q("Organic waste should ideally be…", ["Composted","Thrown in ocean","Burned always","Mixed with batteries"], 0, "Composting returns nutrients to soil."),
          q("Recyclables should be…", ["Clean & separated when possible","Mixed with food","Thrown anywhere","Burned"], 0, "Clean separation improves recycling."),
          q("Hazardous waste should be…", ["Handled separately & safely","Put in organic bin","Thrown in drain","Left on street"], 0, "Separate handling reduces harm."),
          q("A sanitary landfill is designed to…", ["Contain waste safely","Spread waste everywhere","Wash waste into rivers","Make mosquitoes"], 0, "Engineering helps protect soil/water."),
          q("Sorting is part of the waste hierarchy: reduce, reuse, recycle. True?", ["Yes","No","Only reduce matters","Only reuse matters"], 0, "Sorting supports reuse/recycling.")
        ]},
      ]
    },
    {
      id: 5,
      title: "Green Gold",
      theme: "Organic Recycling",
      zones: [
        { id: 13, title: "Compost Command", type: "quiz", boss: false, monster: { name: "Compost Sprite", emoji: "🌿👺", hp: 3 }, questions: [
          q("Good compost needs a mix of…", ["Greens and browns","Only plastic","Only glass","Only metal"], 0, "Greens (wet) + browns (dry) balance compost."),
          q("Turning compost helps because it…", ["Adds oxygen","Adds plastic","Stops decomposition","Makes it colder"], 0, "Oxygen speeds composting."),
          q("Compost can be used as…", ["Fertilizer/soil improver","Battery","Plastic","Paint"], 0, "Compost enriches soil.")
        ]},
        { id: 14, title: "Build Compost", type: "scenario", boss: false, scenario: scenario(
          "You want to start composting at home. What is the best approach?",
          [
            { t: "Mix food scraps with plastics so it’s faster.", ok:false, why:"Plastics contaminate compost." },
            { t: "Use a bin, add greens+browns, keep it moist, turn it regularly.", ok:true, why:"That’s the compost recipe." },
            { t: "Keep it sealed with no air and never touch it.", ok:false, why:"Compost needs airflow." },
            { t: "Throw batteries into it to ‘boost’ it.", ok:false, why:"Batteries are hazardous." },
          ]
        )},
        { id: 15, title: "BOSS: Rot Overlord", type: "quiz", boss: true, monster: { name: "Rot Overlord", emoji: "🪰👹", hp: 5 }, questions: [
          q("Organic waste is an opportunity because it can become…", ["Compost or biogas","Microplastics","Metal","Glass"], 0, "Organic waste can produce useful products."),
          q("Bad smell in compost usually means…", ["Not enough air / too wet","Too much oxygen","Too much plastic","It’s perfect"], 0, "Aeration and balance help."),
          q("Black Soldier Fly tech is used to…", ["Convert organic waste into useful products","Make plastic","Create batteries","Stop recycling"], 0, "It helps process organics efficiently."),
          q("Browns in compost include…", ["Dry leaves/cardboard","Fresh meat only","Batteries","Paint"], 0, "Browns are dry carbon-rich materials."),
          q("Compost helps farms by…", ["Improving soil and reducing chemical fertilizer use","Increasing litter","Blocking drains","Creating plastic"], 0, "Compost improves soil health.")
        ]},
      ]
    },
    {
      id: 6,
      title: "Plastic Revolution",
      theme: "Plastic Recycling",
      zones: [
        { id: 16, title: "Plastic Buster", type: "quiz", boss: false, monster: { name: "Microplastic Mite", emoji: "🧫👺", hp: 3 }, questions: [
          q("PET is commonly used for…", ["Bottles (#1 plastic)","Batteries","Paper","Food scraps"], 0, "PET is plastic #1 often used in bottles."),
          q("Single-use plastics are best replaced by…", ["Reusable alternatives","More single-use items","Burning everything","Dumping"], 0, "Reuse reduces waste."),
          q("Microplastics can end up in…", ["Oceans and food chain","Only the sky","Only glass bins","Only compost"], 0, "Microplastics spread widely.")
        ]},
        { id: 17, title: "Spot Plastic", type: "sort", boss: false, sort: sortPack([
          item("🧴","Water bottle (PET #1)","recyclable"),
          item("🥤","Plastic straw","general"),
          item("🛍️","Plastic bag","general"),
          item("🧼","Shampoo bottle","recyclable"),
          item("🍱","Takeaway container","general"),
          item("🧃","Plastic cup","general"),
          item("🧴","Detergent bottle","recyclable"),
          item("🧸","Plastic toy","general"),
        ])},
        { id: 18, title: "BOSS: Plastic Phantom", type: "quiz", boss: true, monster: { name: "Plastic Phantom", emoji: "👻🧴", hp: 5 }, questions: [
          q("Best first step in waste hierarchy is…", ["Reduce","Recycle only","Dump","Burn"], 0, "Reduce prevents waste in the first place."),
          q("Recycling works best when materials are…", ["Separated and clean","Mixed with food","Soaked in oil","Burned"], 0, "Clean inputs improve recycling."),
          q("Upcycling means…", ["Reusing waste into higher-value items","Throwing away faster","Burning plastic","Hiding trash"], 0, "Upcycling creates value from waste."),
          q("Plastic types are often labelled with numbers…", ["#1–#7","#10–#99","#0 only","No labels exist"], 0, "Resin codes are typically #1–#7."),
          q("Microplastics are harmful because they…", ["Persist and enter ecosystems","Turn into compost","Become water instantly","Only affect paper"], 0, "They persist and can be ingested.")
        ]},
      ]
    },
    {
      id: 7,
      title: "Digital Transformation",
      theme: "SCS",
      zones: [
        { id: 19, title: "SCS Warrior", type: "survey", boss: false, survey: surveyPack(
          "How likely are you to use a waste app to report illegal dumping and check schedules?",
          ["Very likely","Somewhat likely","Not sure","Unlikely"]
        )},
        { id: 20, title: "SCS App", type: "scenario", boss: false, scenario: scenario(
          "You see illegal dumping. What is the best digital action?",
          [
            { t: "Take a photo and report it through the official waste app with location.", ok:true, why:"Reporting helps enforcement and cleanup." },
            { t: "Share it as a rumour with no location.", ok:false, why:"Without details, action is hard." },
            { t: "Ignore it completely.", ok:false, why:"Reporting improves the city." },
            { t: "Dump more waste there.", ok:false, why:"That harms the community." }
          ]
        )},
        { id: 21, title: "BOSS: Bureaucracy Beast", type: "quiz", boss: true, monster: { name: "Bureaucracy Beast", emoji: "📄👹", hp: 5 }, questions: [
          q("A good waste app feature is…", ["Service schedules & reporting","How to dump secretly","How to burn plastic","How to block drains"], 0, "Schedules and reporting help citizens."),
          q("Wallet integration is useful because it can…", ["Pay rewards securely","Increase litter","Block phones","Remove points"], 0, "Wallet credits are a secure reward mechanism."),
          q("Deep links can take players to…", ["App store download page","A random drain","A landfill pit","A ghost site"], 0, "Deep links open the right store/page."),
          q("Digital reporting should include…", ["Photo + GPS/area + details","Only anger","No location","No issue"], 0, "Details help response teams."),
          q("Learning + rewards can drive…", ["Behaviour change","More dumping","More disease","More litter"], 0, "Gamification supports change.")
        ]},
      ]
    },
    {
      id: 8,
      title: "Your Freetown",
      theme: "Be The Mayor",
      zones: [
        { id: 22, title: "Mayor For A Day", type: "feedback", boss: false },
        { id: 23, title: "City Champion", type: "quiz", boss: false, monster: { name: "Civic Sprite", emoji: "🏙️👺", hp: 3 }, questions: [
          q("Which action best supports a clean city?", ["Use bins + follow schedules","Dump in gutters","Burn plastics","Throw in ocean"], 0, "Proper disposal keeps the city healthy."),
          q("Youth engagement matters because…", ["Young people influence community habits","It stops recycling","It blocks drains","It creates waste"], 0, "Youth can lead change."),
          q("Waste hierarchy starts with…", ["Reduce","Dump","Burn","Ignore"], 0, "Reduce is first.")
        ]},
        { id: 24, title: "FINAL BOSS: Landfill King", type: "quiz", boss: true, monster: { name: "Landfill King", emoji: "👑🕳️", hp: 7 }, questions: [
          q("Best way to avoid plastic pollution is to…", ["Reduce single-use plastics","Dump more","Burn everything","Ignore it"], 0, "Reduce prevents waste."),
          q("Sorting helps recycling because…", ["Materials stay cleaner","It mixes everything","It hides trash","It blocks drains"], 0, "Clean separation improves recycling."),
          q("Composting turns organic waste into…", ["Soil nutrients","Microplastics","Glass","Metal"], 0, "Compost improves soil."),
          q("Reporting illegal dumping helps because…", ["Authorities can act","It spreads rumours only","It hides the issue","It increases litter"], 0, "Reports enable action."),
          q("True or false: Waste in streets can cause flooding.", ["True","False","Only at night","Only on Sundays"], 0, "Blocked drains can cause flooding."),
          q("Which is hazardous waste?", ["Battery","Banana peel","Dry leaves","Bread"], 0, "Batteries are hazardous."),
          q("Your role as a citizen includes…", ["Keeping your area clean","Dumping secretly","Burning plastics","Blocking drains"], 0, "Citizen responsibility matters.")
        ]},
      ]
    },
  ];

  // ----------------------------
  // Helpers: content constructors
  // ----------------------------
  function q(text, options, answerIndex, explain){
    return { text, options, answerIndex, explain: explain || "" };
  }
  function scenario(prompt, answers){
    return { prompt, answers };
  }
  function item(emoji, name, bin){
    return { emoji, name, bin };
  }
  function sortPack(items){
    return { items };
  }
  function tfPack(statements){
    return { statements };
  }
  function tf(text, isTrue, explain){
    return { text, isTrue, explain };
  }
  function surveyPack(question, options){
    return { question, options };
  }

  // ----------------------------
  // UI primitives
  // ----------------------------
  const stage = document.getElementById("stage");
  const toastEl = document.getElementById("toast");

  const hudHearts = document.getElementById("hudHearts");
  const hudXP = document.getElementById("hudXP");
  const hudPoints = document.getElementById("hudPoints");

  const tabs = {
    map: document.getElementById("tabMap"),
    dashboard: document.getElementById("tabDashboard"),
    profile: document.getElementById("tabProfile")
  };

  let screenStack = [];

  function showToast(msg){
    toastEl.textContent = msg;
    toastEl.classList.add("is-show");
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(()=>toastEl.classList.remove("is-show"), 1600);
  }

  function updateHUD(){
    hudHearts.textContent = String(G.active.hearts);
    hudXP.textContent = String(G.xp);
    hudPoints.textContent = String(G.points);
  }

  function el(tag, attrs = {}, children = []){
    const n = document.createElement(tag);
    for(const [k,v] of Object.entries(attrs)){
      if(k === "class") n.className = v;
      else if(k === "html") n.innerHTML = v;
      else if(k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2).toLowerCase(), v);
      else if(v === false || v === null || v === undefined) {}
      else n.setAttribute(k, String(v));
    }
    for(const c of children){
      if(c === null || c === undefined) continue;
      if(typeof c === "string") n.appendChild(document.createTextNode(c));
      else n.appendChild(c);
    }
    return n;
  }

  function screen(title, subtitle){
    const root = el("section", { class: "screen" });
    const header = el("div", { class: "screen-header" }, [
      el("h1", { class:"screen-title" }, [title]),
      subtitle ? el("div", { class:"screen-sub" }, [subtitle]) : null
    ]);
    const body = el("div", { class:"screen-body" });
    root.appendChild(header);
    root.appendChild(body);
    return { root, body };
  }

  function pushScreen(node){
    if(screenStack.length){
      screenStack[screenStack.length - 1].classList.remove("is-active");
      screenStack[screenStack.length - 1].classList.add("is-prev");
    }
    stage.appendChild(node);
    requestAnimationFrame(()=>{
      node.classList.add("is-active");
      node.classList.remove("is-prev");
    });
    screenStack.push(node);
  }

  function popScreen(){
    if(screenStack.length <= 1) return;
    const top = screenStack.pop();
    top.classList.remove("is-active");
    top.classList.add("is-prev");
    const prev = screenStack[screenStack.length - 1];
    prev.classList.add("is-active");
    prev.classList.remove("is-prev");
    window.setTimeout(()=> top.remove(), 360);
  }

  function resetStackTo(node){
    while(screenStack.length){
      screenStack.pop().remove();
    }
    screenStack = [];
    pushScreen(node);
  }

  // ----------------------------
  // Audio (Web Audio API synth)
  // ----------------------------
  const AudioFX = (function(){
    let ctx = null;
    let unlocked = false;

    function ensure(){
      if(!ctx){
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
      return ctx;
    }

    function unlock(){
      if(unlocked) return;
      const c = ensure();
      const osc = c.createOscillator();
      const gain = c.createGain();
      gain.gain.value = 0.0001;
      osc.connect(gain).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.02);
      unlocked = true;
    }

    function tone({ type="sine", freq=440, start=0, dur=0.08, gain=0.12 }){
      const c = ensure();
      const t0 = c.currentTime + start;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.01);
    }

    function correct(){
      unlock();
      tone({ type:"square", freq:523.25, start:0.00, dur:0.10, gain:0.12 }); // C5
      tone({ type:"square", freq:659.25, start:0.08, dur:0.10, gain:0.12 }); // E5
      tone({ type:"square", freq:783.99, start:0.16, dur:0.12, gain:0.12 }); // G5
    }

    function wrong(){
      unlock();
      tone({ type:"sawtooth", freq:200, start:0.00, dur:0.14, gain:0.12 });
      tone({ type:"sawtooth", freq:150, start:0.10, dur:0.16, gain:0.10 });
    }

    function hit(){
      unlock();
      tone({ type:"sawtooth", freq:150, start:0.00, dur:0.10, gain:0.10 });
      tone({ type:"square", freq:100, start:0.02, dur:0.12, gain:0.08 });
    }

    function victory(){
      unlock();
      const freqs = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      freqs.forEach((f,i)=> tone({ type:"square", freq:f, start:i*0.07, dur:0.11, gain:0.12 }));
      tone({ type:"square", freq:1046.5, start:0.32, dur:0.25, gain:0.10 });
    }

    function defeat(){
      unlock();
      [440, 392, 349, 294].forEach((f,i)=> tone({ type:"sawtooth", freq:f, start:i*0.08, dur:0.12, gain:0.10 }));
    }

    function mayor(){
      unlock();
      [523.25,659.25,783.99,880,1046.5].forEach((f,i)=> tone({ type:"sine", freq:f, start:i*0.07, dur:0.10, gain:0.12 }));
    }

    function wheel(){
      unlock();
      for(let i=0;i<30;i++){
        tone({ type:"square", freq:250 + i*12, start:i*0.02, dur:0.04, gain:0.06 });
      }
    }

    function boss(){
      unlock();
      [440, 523.25, 440, 523.25, 659.25].forEach((f,i)=> tone({ type:"square", freq:f, start:i*0.07, dur:0.09, gain:0.10 }));
    }

    return { unlock, correct, wrong, hit, victory, defeat, mayor, wheel, boss };
  })();

  // Unlock audio on first user interaction
  window.addEventListener("pointerdown", ()=> AudioFX.unlock(), { once:true });

  // ----------------------------
  // Progress / scoring
  // ----------------------------
  function zoneKey(blockId, zoneId){ return `b${blockId}z${zoneId}`; }
  function blockKey(blockId){ return `b${blockId}`; }

  function maxZonesCleared(){
    return G.zonesCleared.size;
  }

  function starsFromHearts(hearts){
    if(hearts >= 5) return 3;
    if(hearts >= 3) return 2;
    if(hearts >= 1) return 1;
    return 0;
  }

  function scoreFromStars(stars){
    // Phase score is capped at ~100 per zone, matching 12/18/24 zone phase maxima (1200/1800/2400).
    // Stars are converted to a 0–100 scale: 1★≈33, 2★≈67, 3★=100.
    return Math.round(100 * (stars / 3));
  }

  function awardCorrect(){
    G.xp += 10;
    G.streak += 1;
    G.bestStreak = Math.max(G.bestStreak, G.streak);
    AudioFX.correct();
  }

  function awardWrong(){
    G.streak = 0;
    G.active.hearts = Math.max(0, G.active.hearts - 1);
    AudioFX.wrong();
    updateHUD();
  }

  function awardMonsterSlain(){
    G.monstersSlain += 1;
  }

  function computePhase(completeZones){
    if(completeZones >= 24) return 3;
    if(completeZones >= 18) return 2;
    if(completeZones >= 12) return 1;
    return 0;
  }

  function phaseMax(phase){
    if(phase === 1) return 1200;
    if(phase === 2) return 1800;
    if(phase === 3) return 2400;
    return 0;
  }

  function phaseTier(phase, total){
    const max = phaseMax(phase);
    const pct = max ? (total / max) : 0;
    if(pct >= 0.87) return { tier: "Diamond", label: "Diamond (87%+)", pct };
    if(pct >= 0.75) return { tier: "Gold", label: "Gold (75%+)", pct };
    if(pct >= 0.50) return { tier: "Silver", label: "Silver (50%+)", pct };
    if(pct >= 0.33) return { tier: "Bronze", label: "Bronze (33%+)", pct };
    return { tier: "Try Again", label: "Below Bronze", pct };
  }

  function totalScoreUpToBlocks(blockCount){
    // Score from zoneScores map. Count zones whose block <= blockCount
    let total = 0;
    for(const [k,v] of G.zoneScores.entries()){
      const m = /^b(\d+)z/.exec(k);
      if(!m) continue;
      const b = Number(m[1]);
      if(b <= blockCount) total += v.score;
    }
    return total;
  }

  function evaluateBadges(){
    if(G.zonesCleared.size >= 1) G.badges.add("First Victory");
    if(G.monstersSlain >= 1) G.badges.add("Monster Slayer");
    if(G.bestStreak >= 3) G.badges.add("Streak Master");

    // Theme badges (simple: clear all 3 zones for the block)
    for(const b of BLOCKS){
      const allCleared = b.zones.every(z => G.zonesCleared.has(zoneKey(b.id, z.id)));
      if(allCleared){
        if(b.id === 1) G.badges.add("Behaviour Pro");
        if(b.id === 2) G.badges.add("Collection Expert");
        if(b.id === 4) G.badges.add("Sort Master");
        if(b.id === 5) G.badges.add("Compost King");
        if(b.id === 6) G.badges.add("Plastic Fighter");
        if(b.id === 8) G.badges.add("Mayor’s Friend");
      }
    }

    // Completion badges
    if(G.zonesCleared.size >= 24) G.badges.add("LEGEND");
    const p3 = G.phaseResults[3];
    if(p3 && p3.tier === "Diamond") G.badges.add("Diamond Hero");
  }

  function themeMastery(){
    // mastery per block/theme: (sum scores in that block / max possible for that block) * 100
    const out = [];
    for(const b of BLOCKS){
      const max = b.zones.length * 100;
      let sum = 0;
      for(const z of b.zones){
        const k = zoneKey(b.id, z.id);
        const s = G.zoneScores.get(k);
        if(s) sum += s.score;
      }
      const pct = max ? Math.round((sum / max) * 100) : 0;
      const grade = pct === 0 ? "Locked" : (pct < 50 ? "Beginner" : (pct < 80 ? "Learning" : "Expert"));
      out.push({ blockId: b.id, theme: b.theme, pct, grade });
    }
    return out;
  }

  // ----------------------------
  // Navigation tabs
  // ----------------------------
  function setActiveTab(tab){
    for(const [k,btn] of Object.entries(tabs)){
      btn.classList.toggle("is-active", k === tab);
    }
  }

  tabs.map.addEventListener("click", () => { setActiveTab("map"); resetStackTo(screenMap().root); });
  tabs.dashboard.addEventListener("click", () => { setActiveTab("dashboard"); resetStackTo(screenDashboard().root); });
  tabs.profile.addEventListener("click", () => { setActiveTab("profile"); resetStackTo(screenProfile().root); });

  // ----------------------------
  // Screens
  // ----------------------------
  function screenSplash(){
    const s = screen("Waste Warrior", "Clean Freetown — Learn. Play. Win.");
    const body = s.body;

    body.appendChild(el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, ["Mission"]),
        el("div", { class:"v" }, ["Beat waste monsters across 8 blocks."])
      ]),
      el("small", { class:"help" }, [
        "Progress through the waste value chain: behaviour → collection → transfer → sorting → organics → plastics → SCS app → be the mayor."
      ]),
      el("div", { style:"height:12px" }),
      el("button", { class:"btn primary", onClick: () => pushScreen(screenRegister().root) }, ["Start"])
    ]));

    body.appendChild(el("div", { style:"height:10px" }));
    body.appendChild(el("small", { class:"help" }, [
      "Prototype: data is stored in-memory only. Refreshing will reset progress."
    ]));

    return s;
  }

  function screenRegister(){
    const s = screen("Register", "Create your warrior profile (prototype).");
    const body = s.body;

    const nameIn = el("input", { class:"input", placeholder:"Your name", value: G.user.name });
    const phoneIn = el("input", { class:"input", placeholder:"Phone (e.g. +232...)", value: G.user.phone, inputmode:"tel" });

    const save = () => {
      const name = nameIn.value.trim();
      const phone = phoneIn.value.trim();
      if(!name || !phone){
        showToast("Please enter name and phone.");
        return;
      }
      G.user.name = name;
      G.user.phone = phone;
      showToast("Welcome, Warrior!");
      setActiveTab("map");
      resetStackTo(screenMap().root);
    };

    body.appendChild(el("div", { class:"card" }, [
      el("label", { class:"label" }, ["Display name"]),
      nameIn,
      el("label", { class:"label" }, ["Phone number"]),
      phoneIn,
      el("div", { style:"height:12px" }),
      el("button", { class:"btn primary", onClick: save }, ["Continue"])
    ]));

    body.appendChild(el("div", { style:"height:12px" }));
    body.appendChild(el("button", { class:"btn ghost", onClick: popScreen }, ["Back"]));
    return s;
  }

  function nextPlayableZone(){
    // Linear progression: unlock next zone in sequence
    for(const b of BLOCKS){
      for(const z of b.zones){
        const k = zoneKey(b.id, z.id);
        if(!G.zonesCleared.has(k)) return { block: b, zone: z };
      }
    }
    return null;
  }

  function isZoneUnlocked(blockId, zoneId){
    const target = zoneKey(blockId, zoneId);
    if(G.zonesCleared.has(target)) return true;
    const next = nextPlayableZone();
    return next && next.block.id === blockId && next.zone.id === zoneId;
  }

  function screenMap(){
    const s = screen("Map", "Choose your next zone. Beat the boss to clear a block.");
    const body = s.body;

    const next = nextPlayableZone();
    if(!G.user.name){
      body.appendChild(el("div", { class:"card" }, [
        el("div", { class:"kv" }, [
          el("div", { class:"k" }, ["Status"]),
          el("div", { class:"v" }, ["Not registered"])
        ]),
        el("small", { class:"help" }, ["Register to start playing."]),
        el("div", { style:"height:12px" }),
        el("button", { class:"btn primary", onClick: () => resetStackTo(screenRegister().root) }, ["Register"])
      ]));
      return s;
    }

    body.appendChild(el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, ["Warrior"]),
        el("div", { class:"v" }, [G.user.name])
      ]),
      el("div", { class:"kv", style:"margin-top:6px" }, [
        el("div", { class:"k" }, ["Next zone"]),
        el("div", { class:"v" }, [next ? `Block ${next.block.id}: ${next.block.title} → ${next.zone.title}` : "All zones cleared!"])
      ]),
      el("small", { class:"help" }, ["Tip: Stars depend on remaining hearts at the end of a zone."])
    ]));

    body.appendChild(el("div", { style:"height:10px" }));

    for(const r of REGIONS){
      const regionEl = el("div", { class:"region" }, [
        el("div", { class:"region-title" }, [
          el("span", { }, [r.name]),
          el("span", { class:"badge", style:`border-color:${r.color};` }, [r.area])
        ])
      ]);

      for(const blockId of r.blocks){
        const b = BLOCKS.find(x => x.id === blockId);
        const clearedZones = b.zones.filter(z => G.zonesCleared.has(zoneKey(b.id, z.id))).length;
        const isCleared = clearedZones === b.zones.length;

        const blockEl = el("div", { class:"block" }, [
          el("div", { class:"block-head" }, [
            el("div", { }, [
              el("div", { class:"block-name" }, [`Block ${b.id}: ${b.title}`]),
              el("div", { class:"block-theme" }, [b.theme])
            ]),
            el("div", { class:"badge", style: isCleared ? "background: rgba(39,174,74,.12); border-color: rgba(39,174,74,.22);" : "" }, [
              isCleared ? "Cleared ✅" : `${clearedZones}/${b.zones.length} zones`
            ])
          ])
        ]);

        const zonesRow = el("div", { class:"zones" });

        for(const z of b.zones){
          const k = zoneKey(b.id, z.id);
          const done = G.zonesCleared.has(k);
          const unlocked = isZoneUnlocked(b.id, z.id);
          const pill = el("button", {
            class: "zone-pill" + (done ? " is-done" : "") + (!unlocked ? " is-locked" : ""),
            disabled: !unlocked,
            onClick: () => startZone(b, z)
          }, [
            el("div", { class:"zone-pill-title" }, [z.title]),
            el("div", { class:"zone-pill-sub" }, [done ? `${G.zoneScores.get(k)?.stars || 0}★` : (unlocked ? "Play" : "Locked")])
          ]);
          zonesRow.appendChild(pill);
        }

        blockEl.appendChild(zonesRow);
        regionEl.appendChild(blockEl);
      }

      body.appendChild(regionEl);
      body.appendChild(el("div", { style:"height:10px" }));
    }

    return s;
  }

  function screenDashboard(){
    const s = screen("Dashboard", "Your learning progress across the waste value chain.");
    const body = s.body;

    // Hero stats bar
    body.appendChild(el("div", { class:"grid cols-2" }, [
      statCard("⚡ XP", G.xp),
      statCard("💎 Points", G.points),
      statCard("👹 Monsters slain", G.monstersSlain),
      statCard("✅ Zones completed", G.zonesCleared.size),
    ]));

    body.appendChild(el("div", { style:"height:10px" }));

    // Learning progress
    const prog = themeMastery();
    body.appendChild(el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, ["Learning progress"]),
        el("div", { class:"v" }, ["8 themes"])
      ]),
      el("div", { style:"height:10px" }),
      ...prog.map(p => progressRow(`Block ${p.blockId}: ${p.theme}`, p.pct, p.grade))
    ]));

    body.appendChild(el("div", { style:"height:10px" }));

    // Badges grid
    const allBadges = [
      "First Victory","Monster Slayer","Streak Master",
      "Behaviour Pro","Collection Expert","Sort Master","Compost King","Plastic Fighter","Mayor’s Friend",
      "Diamond Hero","Dragon Slayer","LEGEND"
    ];
    body.appendChild(el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, ["Badges & medals"]),
        el("div", { class:"v" }, [`${G.badges.size}/${allBadges.length}`])
      ]),
      el("div", { style:"height:10px" }),
      el("div", { class:"grid cols-3" }, allBadges.map(b => {
        const owned = G.badges.has(b);
        return el("div", {
          class:"card",
          style: "padding:10px; border-radius:14px;" + (owned ? "border-color: rgba(39,174,74,.22); background: rgba(39,174,74,.08);" : "opacity:.55;")
        }, [
          el("div", { style:"font-weight:1000; font-size:13px" }, [owned ? "🏅 " + b : "🔒 " + b])
        ]);
      }))
    ]));

    body.appendChild(el("div", { style:"height:10px" }));

    // Certificates / phases
    const phaseCard = el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, ["Certificates"]),
        el("div", { class:"v" }, ["Phase checkpoints"])
      ]),
      el("small", { class:"help" }, [
        "Phase 1: Blocks 1–4 (12 zones), Phase 2: Blocks 1–6 (18 zones), Phase 3: All blocks (24 zones)."
      ]),
      el("div", { style:"height:10px" }),
    ]);

    for(const phase of [1,2,3]){
      const reached = maxZonesCleared() >= (phase === 1 ? 12 : phase === 2 ? 18 : 24);
      const pr = G.phaseResults[phase];
      const title = phase === 1 ? "Phase 1 Certificate" : phase === 2 ? "Phase 2 Certificate" : "Completion Certificate";
      phaseCard.appendChild(el("div", { class:"kv", style:"margin-top:8px" }, [
        el("div", { class:"k" }, [title]),
        el("div", { class:"v" }, [pr ? `${pr.tier} • ${Math.round(pr.pct*100)}%` : (reached ? "Ready to claim" : "Locked")])
      ]));
    }

    body.appendChild(phaseCard);

    body.appendChild(el("div", { style:"height:10px" }));

    // Journey timeline
    body.appendChild(el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, ["Journey timeline"]),
        el("div", { class:"v" }, ["8 blocks"])
      ]),
      el("div", { style:"height:10px" }),
      el("div", { class:"grid cols-4" }, BLOCKS.map(b => {
        const done = b.zones.every(z => G.zonesCleared.has(zoneKey(b.id, z.id)));
        const current = nextPlayableZone() && nextPlayableZone().block.id === b.id;
        const style = done ? "border-color: rgba(39,174,74,.22); background: rgba(39,174,74,.08);" :
                     current ? "border-color: rgba(212,160,23,.22); background: rgba(212,160,23,.08);" :
                     "opacity:.65;";
        return el("div", { class:"card", style: "padding:10px; border-radius:14px;" + style }, [
          el("div", { style:"font-weight:1000; font-size:13px" }, [`${done ? "✅" : current ? "⭐" : "🔒"} Block ${b.id}`]),
          el("div", { style:"color: var(--muted); font-size:12px; font-weight:900; margin-top:4px" }, [b.title])
        ]);
      }))
    ]));

    return s;
  }

  function statCard(label, value){
    return el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, [label]),
        el("div", { class:"v" }, [String(value)])
      ])
    ]);
  }

  function progressRow(label, pct, grade){
    const row = el("div", { style:"margin-top:10px" });
    row.appendChild(el("div", { class:"kv" }, [
      el("div", { class:"k" }, [label]),
      el("div", { class:"v" }, [`${pct}% • ${grade}`])
    ]));
    const bar = el("div", { class:"pbar", style:"margin-top:6px" }, [
      el("div", { style:`width:${Math.max(0, Math.min(100, pct))}%;` })
    ]);
    row.appendChild(bar);
    return row;
  }

  function screenProfile(){
    const s = screen("Profile", "Your hero stats and settings.");
    const body = s.body;

    if(!G.user.name){
      body.appendChild(el("div", { class:"card" }, [
        el("small", { class:"help" }, ["Register to create your profile."]),
        el("div", { style:"height:12px" }),
        el("button", { class:"btn primary", onClick: () => resetStackTo(screenRegister().root) }, ["Register"])
      ]));
      return s;
    }

    body.appendChild(el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, ["Name"]),
        el("div", { class:"v" }, [G.user.name])
      ]),
      el("div", { class:"kv", style:"margin-top:6px" }, [
        el("div", { class:"k" }, ["Phone"]),
        el("div", { class:"v" }, [G.user.phone])
      ]),
      el("div", { class:"kv", style:"margin-top:6px" }, [
        el("div", { class:"k" }, ["Rank"]),
        el("div", { class:"v" }, [rankFromXP(G.xp)])
      ]),
      el("div", { class:"kv", style:"margin-top:6px" }, [
        el("div", { class:"k" }, ["Best streak"]),
        el("div", { class:"v" }, [String(G.bestStreak)])
      ]),
      el("div", { style:"height:12px" }),
      el("button", { class:"btn ghost", onClick: () => {
        if(confirm("Reset all progress? (Prototype data will be cleared)")){
          resetGame();
          showToast("Progress reset.");
          setActiveTab("map");
          resetStackTo(screenSplash().root);
        }
      } }, ["Reset progress"])
    ]));

    body.appendChild(el("div", { style:"height:10px" }));

    body.appendChild(el("div", { class:"card" }, [
      el("small", { class:"help" }, [
        "Tip: to test service worker (offline mode) you must serve the folder using a local web server (not file://)."
      ])
    ]));

    return s;
  }

  function rankFromXP(xp){
    if(xp >= 2400) return "Legend";
    if(xp >= 1600) return "Hero";
    if(xp >= 800) return "Warrior";
    return "Rookie";
  }

  // ----------------------------
  // Zone start / mode dispatch
  // ----------------------------
  function startZone(block, zone){
    // Reset zone runtime state
    G.active.blockId = block.id;
    G.active.zoneId = zone.id;
    G.active.mode = zone.type;
    G.active.hearts = 5;
    G.active.startedAt = Date.now();
    updateHUD();

    if(zone.boss) AudioFX.boss();

    if(zone.type === "quiz"){
      pushScreen(screenQuizBattle(block, zone).root);
    } else if(zone.type === "scenario"){
      pushScreen(screenScenario(block, zone).root);
    } else if(zone.type === "sort"){
      pushScreen(screenSpeedSort(block, zone).root);
    } else if(zone.type === "tf"){
      pushScreen(screenTrueFalse(block, zone).root);
    } else if(zone.type === "feedback"){
      pushScreen(screenMayorFeedback(block, zone).root);
    } else if(zone.type === "survey"){
      pushScreen(screenSurvey(block, zone).root);
    } else if(zone.type === "chat"){
      pushScreen(screenReportIssue(block, zone).root);
    } else {
      showToast("Unknown zone type.");
    }
  }

  function endZone({ block, zone, won, extra = {} }){
    const timeSpent = Math.max(1, Math.round((Date.now() - G.active.startedAt)/1000));
    if(!won){
      AudioFX.defeat();
      pushScreen(screenDefeat(block, zone).root);
      return;
    }

    const stars = starsFromHearts(G.active.hearts);
    const score = scoreFromStars(stars);

    const k = zoneKey(block.id, zone.id);
    G.zonesCleared.add(k);
    G.zoneScores.set(k, { stars, score, timeSpent, mode: zone.type, ...extra });
    G.points += score;

    // Boss = monster slain
    if(zone.boss){
      G.blockCleared.add(blockKey(block.id));
      awardMonsterSlain();
    }

    evaluateBadges();
    updateHUD();

    AudioFX.victory();
    pushScreen(screenZoneComplete(block, zone, { stars, score, timeSpent }).root);
  }

  function maybeCheckpointFlow(block){
    // After boss, show Mayor Meeting -> Lucky Wheel -> Phase Checkpoint -> Map
    if(!G.blockCleared.has(blockKey(block.id))) return false;

    pushScreen(screenMayorMeeting(block).root);
    return true;
  }

  // ----------------------------
  // Quiz Battle
  // ----------------------------
  function screenQuizBattle(block, zone){
    const s = screen(zone.boss ? zone.title : zone.title, zone.boss ? "Boss battle — answer to damage the monster." : "Answer fast to defeat the monster.");
    const body = s.body;

    const monster = JSON.parse(JSON.stringify(zone.monster || { name:"Waste Monster", emoji:"👾", hp:3 }));
    let hp = monster.hp;

    let qIndex = 0;
    let timer = 15;
    let timerId = null;
    let used5050 = false;
    let usedSkip = false;
    let usedPlus10 = false;

    const monsterEl = el("div", { class:"monster" }, [
      el("div", { class:"monster-left" }, [
        el("div", { class:"monster-emoji" }, [monster.emoji || "👾"]),
        el("div", { }, [
          el("div", { class:"monster-name" }, [monster.name || "Monster"]),
          el("div", { style:"color: var(--muted); font-weight:900; font-size:12px; margin-top:2px" }, [`HP: `, el("span",{id:"hpText"},[String(hp)])])
        ])
      ]),
      el("div", { class:"hpbar" }, [ el("div", { id:"hpFill" }) ])
    ]);

    const timerEl = el("div", { class:"timer" }, [
      el("div", { class:"tleft" }, ["⏳ Time"]),
      el("div", { class:"tvalue", id:"tValue" }, [String(timer)])
    ]);

    const qText = el("div", { class:"qtext", id:"qText" });
    const answers = el("div", { class:"answers", id:"answers" });

    const lifeRow = el("div", { class:"lifelines" }, [
      el("button", { class:"btn secondary", id:"life5050", onClick: () => {
        if(used5050) return;
        used5050 = true;
        apply5050();
        showToast("50:50 used");
        const b = s.root.querySelector("#life5050"); if(b) b.setAttribute("disabled","true");
      } }, ["50:50"]),
      el("button", { class:"btn secondary", id:"lifeSkip", onClick: () => {
        if(usedSkip) return;
        usedSkip = true;
        showToast("Skipped! Monster takes damage.");
        const b = s.root.querySelector("#lifeSkip"); if(b) b.setAttribute("disabled","true");
        damageMonster();
        nextQuestion();
      } }, ["Skip"]),
      el("button", { class:"btn secondary", id:"lifePlus10", onClick: () => {
        if(usedPlus10) return;
        usedPlus10 = true;
        timer += 10;
        renderTimer();
        showToast("+10s added");
        const b = s.root.querySelector("#lifePlus10"); if(b) b.setAttribute("disabled","true");
      } }, ["+10s"]),
    ]);

    body.appendChild(monsterEl);
    body.appendChild(timerEl);
    body.appendChild(qText);
    body.appendChild(answers);
    body.appendChild(lifeRow);

    body.appendChild(el("div", { style:"height:10px" }));
    body.appendChild(el("button", { class:"btn ghost", onClick: () => { stopTimer(); popScreen(); } }, ["Back to Map"]));

    function renderMonster(){
      const pct = Math.max(0, hp / monster.hp);
      const fill = s.root.querySelector("#hpFill");
      if(fill) fill.style.width = `${Math.round(pct * 100)}%`;
      const ht = s.root.querySelector("#hpText");
      if(ht) ht.textContent = String(hp);
    }

    function renderTimer(){
      const tv = s.root.querySelector("#tValue");
      if(!tv) return;
      tv.textContent = String(timer);
      tv.style.color = timer <= 5 ? "var(--orange)" : "var(--gold)";
    }

    function stopTimer(){
      if(timerId) window.clearInterval(timerId);
      timerId = null;
    }

    function startTimer(){
      stopTimer();
      timerId = window.setInterval(() => {
        timer -= 1;
        renderTimer();
        if(timer <= 0){
          stopTimer();
          // Timeout = wrong
          handleWrong(null, true);
        }
      }, 1000);
    }

    function currentQ(){
      return zone.questions[qIndex];
    }

    function renderQuestion(){
      const q = currentQ();
      if(!q){
        endZone({ block, zone, won:true });
        return;
      }
      qText.textContent = `Q${qIndex + 1}: ${q.text}`;
      answers.innerHTML = "";

      q.options.forEach((opt, idx) => {
        const btn = el("button", { class:"answer", onClick: () => handleAnswer(idx) }, [opt]);
        btn.dataset.index = String(idx);
        answers.appendChild(btn);
      });

      timer = 15;
      renderTimer();
      startTimer();
      renderMonster();
    }

    function disableAnswers(){
      [...answers.querySelectorAll("button.answer")].forEach(b => b.setAttribute("disabled","true"));
    }

    function handleAnswer(idx){
      disableAnswers();
      stopTimer();

      const q = currentQ();
      const correct = idx === q.answerIndex;

      const btns = [...answers.querySelectorAll("button.answer")];
      btns.forEach(b => {
        const i = Number(b.dataset.index);
        if(i === q.answerIndex) b.classList.add("is-correct");
        else if(i === idx) b.classList.add("is-wrong");
      });

      if(correct){
        awardCorrect();
        damageMonster();
        showToast("Correct! 💥");
        setTimeout(() => nextQuestion(), 520);
      }else{
        handleWrong(q, false);
      }
    }

    function handleWrong(q, timedOut){
      awardWrong();
      disableAnswers();

      if(q){
        const btns = [...answers.querySelectorAll("button.answer")];
        btns.forEach(b => {
          const i = Number(b.dataset.index);
          if(i === q.answerIndex) b.classList.add("is-correct");
        });
      }

      if(G.active.hearts <= 0){
        stopTimer();
        endZone({ block, zone, won:false, extra:{ timedOut: !!timedOut } });
        return;
      }

      showToast(timedOut ? "Time's up! -1 ❤️" : "Wrong! -1 ❤️");
      setTimeout(() => nextQuestion(), 720);
    }

    function damageMonster(){
      hp = Math.max(0, hp - 1);
      AudioFX.hit();
      renderMonster();
      if(hp <= 0){
        stopTimer();
        // Complete zone
        setTimeout(() => endZone({ block, zone, won:true }), 420);
      }
    }

    function nextQuestion(){
      qIndex += 1;
      renderQuestion();
    }

    function apply5050(){
      const q = currentQ();
      const wrongIdx = q.options
        .map((_,i)=>i)
        .filter(i=>i !== q.answerIndex);

      shuffle(wrongIdx);

      const toDisable = wrongIdx.slice(0,2);
      [...answers.querySelectorAll("button.answer")].forEach(b => {
        const i = Number(b.dataset.index);
        if(toDisable.includes(i)){
          b.setAttribute("disabled","true");
          b.style.opacity = "0.35";
        }
      });
    }

    renderQuestion();
    return s;
  }

  // ----------------------------
  // Scenario mode
  // ----------------------------
  function screenScenario(block, zone){
    const s = screen(zone.title, "What would you do? Choose the best response.");
    const body = s.body;

    const sc = zone.scenario;
    const prompt = el("div", { class:"card" }, [
      el("div", { style:"font-weight:1000" }, ["Scenario"]),
      el("div", { style:"margin-top:8px; font-weight:900; line-height:1.35" }, [sc.prompt]),
    ]);

    const answers = el("div", { class:"answers" });

    sc.answers.forEach((a) => {
      const btn = el("button", { class:"answer", onClick: () => handle(a, btn) }, [a.t]);
      answers.appendChild(btn);
    });

    function handle(a){
      [...answers.querySelectorAll("button")].forEach(b => b.setAttribute("disabled","true"));

      if(a.ok){
        awardCorrect();
        AudioFX.correct();
        showToast("Best choice ✅");
        setTimeout(() => endZone({ block, zone, won:true, extra:{ choice:a.t } }), 420);
      } else {
        awardWrong();
        showToast("Not best ❌ (-1 ❤️)");
        if(G.active.hearts <= 0){
          endZone({ block, zone, won:false, extra:{ choice:a.t } });
          return;
        }
        setTimeout(() => {
          pushScreen(screenMiniExplain(zone.title, a.why, () => endZone({ block, zone, won:true, extra:{ choice:a.t } })).root);
        }, 420);
      }
      updateHUD();
    }

    body.appendChild(prompt);
    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(answers);
    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => { popScreen(); }},["Back"]));
    return s;
  }

  function screenMiniExplain(title, text, onContinue){
    const s = screen("Learning moment", title);
    const body = s.body;
    body.appendChild(el("div",{class:"card"},[
      el("div",{style:"font-weight:1000"},["Why?"]),
      el("div",{style:"margin-top:8px; color: var(--muted); font-weight:900; line-height:1.4"},[text]),
      el("div",{style:"height:12px"}),
      el("button",{class:"btn primary", onClick: () => { popScreen(); onContinue(); }},["Continue"])
    ]));
    return s;
  }

  // ----------------------------
  // Speed Sort
  // ----------------------------
  function screenSpeedSort(block, zone){
    const s = screen(zone.title, "Speed Sort — tap the correct bin for each item.");
    const body = s.body;

    const pack = zone.sort;
    const items = pack.items.slice();
    shuffle(items);

    let idx = 0;
    let correct = 0;
    let total = items.length;

    const info = el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, ["Items"]),
        el("div", { class:"v", id:"sortCount" }, [`${idx}/${total}`])
      ]),
      el("small", { class:"help" }, ["Wrong sorts cost 1 heart."])
    ]);

    const itemCard = el("div", { class:"item-card" }, [
      el("div", { class:"item-emoji", id:"itemEmoji" }),
      el("div", { class:"item-name", id:"itemName" })
    ]);

    const bins = el("div", { class:"bins" }, [
      binBtn("Organic", "Food & plant waste", "organic"),
      binBtn("Recyclable", "Paper, bottles, etc.", "recyclable"),
      binBtn("Hazardous", "Batteries, chemicals", "hazardous"),
      binBtn("General", "Mixed waste", "general"),
    ]);

    function binBtn(name, sub, key){
      return el("button", { class:"bin", onClick: () => pick(key) }, [
        el("div", {}, [name]),
        el("small", {}, [sub])
      ]);
    }

    function render(){
      const it = items[idx];
      const c = s.root.querySelector("#sortCount");
      if(c) c.textContent = `${idx + 1}/${total}`;
      const e = s.root.querySelector("#itemEmoji");
      if(e) e.textContent = it.emoji;
      const n = s.root.querySelector("#itemName");
      if(n) n.textContent = it.name;
    }

    function pick(key){
      const it = items[idx];
      if(!it) return;

      if(key === it.bin){
        correct += 1;
        awardCorrect();
        showToast("Correct ✅");
      }else{
        awardWrong();
        showToast("Wrong bin ❌ (-1 ❤️)");
        if(G.active.hearts <= 0){
          endZone({ block, zone, won:false, extra:{ correct, total } });
          return;
        }
      }

      updateHUD();
      idx += 1;
      if(idx >= total){
        endZone({ block, zone, won:true, extra:{ correct, total } });
        return;
      }
      render();
    }

    body.appendChild(info);
    body.appendChild(itemCard);
    body.appendChild(bins);
    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => popScreen()},["Back"]));

    render();
    return s;
  }

  // ----------------------------
  // True/False Rapid Fire
  // ----------------------------
  function screenTrueFalse(block, zone){
    const s = screen(zone.title, "True/False — decide quickly.");
    const body = s.body;

    const pack = zone.tf;
    const st = pack.statements.slice();
    let idx = 0;
    let timer = 10;
    let timerId = null;

    const top = el("div", { class:"card" }, [
      el("div", { class:"kv" }, [
        el("div", { class:"k" }, ["Statement"]),
        el("div", { class:"v", id:"tfCount" }, [`${idx + 1}/${st.length}`])
      ]),
      el("div", { class:"kv", style:"margin-top:6px" }, [
        el("div", { class:"k" }, ["Time"]),
        el("div", { class:"v", id:"tfTime", style:"font-family: 'Lilita One', cursive; color: var(--gold);" }, [String(timer)])
      ])
    ]);

    const text = el("div", { class:"card", id:"tfText", style:"margin-top:10px; font-weight:1000; line-height:1.35" });
    const btns = el("div", { class:"lifelines" }, [
      el("button", { class:"btn primary", onClick: () => answer(true) }, ["TRUE"]),
      el("button", { class:"btn", onClick: () => answer(false) }, ["FALSE"]),
    ]);

    function stop(){
      if(timerId) window.clearInterval(timerId);
      timerId = null;
    }
    function start(){
      stop();
      timerId = window.setInterval(() => {
        timer -= 1;
        renderTimer();
        if(timer <= 0){
          stop();
          handleWrong(true);
        }
      }, 1000);
    }
    function renderTimer(){
      const elT = s.root.querySelector("#tfTime");
      if(!elT) return;
      elT.textContent = String(timer);
      elT.style.color = timer <= 3 ? "var(--orange)" : "var(--gold)";
    }
    function render(){
      const cur = st[idx];
      if(!cur){
        endZone({ block, zone, won:true });
        return;
      }
      const c = s.root.querySelector("#tfCount"); if(c) c.textContent = `${idx + 1}/${st.length}`;
      text.textContent = cur.text;
      timer = 10;
      renderTimer();
      start();
    }

    function answer(val){
      stop();
      const cur = st[idx];
      if(val === cur.isTrue){
        awardCorrect();
        showToast("Correct ✅");
        idx += 1;
        render();
      } else {
        handleWrong(false);
      }
      updateHUD();
    }

    function handleWrong(timeout){
      awardWrong();
      const cur = st[idx];
      showToast(timeout ? "Time's up ❌ (-1 ❤️)" : "Wrong ❌ (-1 ❤️)");
      if(G.active.hearts <= 0){
        endZone({ block, zone, won:false, extra:{ timeout: !!timeout } });
        return;
      }
      // Show correct fact quickly
      pushScreen(screenMiniExplain("Correct fact", cur.explain, () => { idx += 1; render(); }).root);
    }

    body.appendChild(top);
    body.appendChild(text);
    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(btns);
    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => { stop(); popScreen(); }},["Back"]));

    render();
    return s;
  }

  // ----------------------------
  // Mayor Feedback (Block 8)
  // ----------------------------
  function screenMayorFeedback(block, zone){
    const s = screen(zone.title, "Be the Mayor — your answers help improve the city.");
    const body = s.body;

    const priorities = ["More bins", "Better collection schedules", "Stop illegal dumping", "Recycling programs", "Community cleanups", "Education in schools"];
    const youth = ["Clean-up clubs", "School challenges", "Social media campaigns", "Reward programs", "Volunteer days", "Art from waste"];

    const pr = el("div", { class:"card" }, [
      el("div", { style:"font-weight:1000" }, ["1) Your top priority"]),
      el("small", { class:"help" }, ["Pick one."]),
      el("div", { style:"height:8px" }),
      ...priorities.map((p,i)=> {
        const id = `prio_${i}`;
        return el("label", { style:"display:flex; gap:10px; align-items:center; margin-top:8px; font-weight:900;" }, [
          el("input", { type:"radio", name:"priority", value:p, id }),
          el("span", {}, [p])
        ]);
      })
    ]);

    const open = el("div", { class:"card", style:"margin-top:10px" }, [
      el("div", { style:"font-weight:1000" }, ["2) One thing you'd change"]),
      el("small", { class:"help" }, ["Write one clear suggestion."]),
      el("div", { style:"height:8px" }),
      el("textarea", { class:"input", id:"openText", rows:"4", placeholder:"Example: Add more bins near the market and enforce anti-dumping rules." })
    ]);

    const y = el("div", { class:"card", style:"margin-top:10px" }, [
      el("div", { style:"font-weight:1000" }, ["3) Youth engagement"]),
      el("small", { class:"help" }, ["Pick up to 2."]),
      el("div", { style:"height:8px" }),
      ...youth.map((p,i)=> {
        const id = `y_${i}`;
        return el("label", { style:"display:flex; gap:10px; align-items:center; margin-top:8px; font-weight:900;" }, [
          el("input", { type:"checkbox", value:p, id }),
          el("span", {}, [p])
        ]);
      })
    ]);

    const submit = el("button", { class:"btn primary", style:"margin-top:10px", onClick: () => {
      const pri = body.querySelector("input[name='priority']:checked")?.value || "";
      const openText = document.getElementById("openText").value.trim();
      const youthPicked = [...body.querySelectorAll("input[type='checkbox']:checked")].map(x=>x.value).slice(0,2);

      if(!pri){
        showToast("Pick a priority first.");
        return;
      }
      if(!openText){
        showToast("Write one suggestion.");
        return;
      }

      // Feedback submission always gives full XP (prototype)
      G.xp += 30;
      G.streak += 1;
      G.bestStreak = Math.max(G.bestStreak, G.streak);

      G.feedback.push({ priority: pri, openText, youth: youthPicked, at: Date.now() });
      AudioFX.mayor();
      showToast("Thanks, Mayor! 🎖️");

      updateHUD();
      endZone({ block, zone, won:true, extra:{ pri, youth: youthPicked } });
    } }, ["Submit feedback"]);

    body.appendChild(pr);
    body.appendChild(open);
    body.appendChild(y);
    body.appendChild(submit);
    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => popScreen()},["Back"]));

    return s;
  }

  // ----------------------------
  // Survey (Block 7)
  // ----------------------------
  function screenSurvey(block, zone){
    const s = screen(zone.title, "Quick survey — your answer helps improve services.");
    const body = s.body;
    const pack = zone.survey;

    const wrap = el("div", { class:"card" }, [
      el("div", { style:"font-weight:1000" }, [pack.question]),
      el("div", { style:"height:10px" }),
    ]);

    pack.options.forEach((opt, i) => {
      const id = `sv_${i}`;
      wrap.appendChild(el("label", { style:"display:flex; gap:10px; align-items:center; margin-top:8px; font-weight:900;" }, [
        el("input", { type:"radio", name:"sv", value:opt, id }),
        el("span", {}, [opt])
      ]));
    });

    wrap.appendChild(el("div",{style:"height:12px"}));
    wrap.appendChild(el("button",{class:"btn primary", onClick: () => {
      const val = body.querySelector("input[name='sv']:checked")?.value || "";
      if(!val){
        showToast("Choose one option.");
        return;
      }
      // Always grant XP for survey completion
      G.xp += 20;
      G.streak += 1;
      G.bestStreak = Math.max(G.bestStreak, G.streak);
      showToast("Survey saved ✅");
      updateHUD();
      endZone({ block, zone, won:true, extra:{ val } });
    }},["Submit"]));

    body.appendChild(wrap);
    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => popScreen()},["Back"]));
    return s;
  }

  // ----------------------------
  // "AI Chat Box" placeholder (Block 3, Zone 8)
  // ----------------------------
  function screenReportIssue(block, zone){
    const s = screen(zone.title, "Write a complaint report (prototype).");
    const body = s.body;

    const box = el("div", { class:"card" }, [
      el("div",{style:"font-weight:1000"},["Report template"]),
      el("small",{class:"help"},["Include location, what happened, and when it happened."]),
      el("div",{style:"height:8px"}),
      el("textarea",{class:"input", id:"repText", rows:"5", placeholder:"Location: ...\nIssue: ...\nWhen: ...\nDetails: ..."}),
      el("div",{style:"height:10px"}),
      el("button",{class:"btn primary", onClick: () => {
        const t = document.getElementById("repText").value.trim();
        if(!t){
          showToast("Write a short report first.");
          return;
        }
        // Reward XP for civic action
        G.xp += 20;
        G.streak += 1;
        G.bestStreak = Math.max(G.bestStreak, G.streak);
        showToast("Report saved ✅");
        updateHUD();
        endZone({ block, zone, won:true, extra:{ report: t.slice(0,140) } });
      }},["Submit report"])
    ]);

    body.appendChild(box);
    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => popScreen()},["Back"]));
    return s;
  }

  // ----------------------------
  // Zone Complete / Defeat / Mayor / Wheel / Phase checkpoint
  // ----------------------------
  function screenZoneComplete(block, zone, r){
    const s = screen("Zone Complete!", `Block ${block.id}: ${block.title}`);
    const body = s.body;

    body.appendChild(el("div",{class:"card"},[
      el("div",{class:"kv"},[
        el("div",{class:"k"},["Zone"]),
        el("div",{class:"v"},[zone.title])
      ]),
      el("div",{class:"kv", style:"margin-top:6px"},[
        el("div",{class:"k"},["Stars"]),
        el("div",{class:"v"},[starsEl(r.stars)])
      ]),
      el("div",{class:"kv", style:"margin-top:6px"},[
        el("div",{class:"k"},["Zone score"]),
        el("div",{class:"v"},[String(r.score), " 💎"])
      ]),
      el("div",{class:"kv", style:"margin-top:6px"},[
        el("div",{class:"k"},["Time spent"]),
        el("div",{class:"v"},[`${r.timeSpent}s`])
      ]),
      el("small",{class:"help", style:"margin-top:8px"},[
        "Stars are based on remaining hearts at the end of the zone."
      ])
    ]));

    body.appendChild(el("div",{style:"height:10px"}));

    const isBoss = !!zone.boss;
    if(isBoss){
      body.appendChild(el("div",{class:"card"},[
        el("div",{style:"font-weight:1000"},["Boss defeated! 👑"]),
        el("small",{class:"help"},["Meet the Mayor, spin the Lucky Wheel, and check your phase rewards."])
      ]));

      body.appendChild(el("div",{style:"height:10px"}));
      body.appendChild(el("button",{class:"btn primary", onClick: () => {
        // Kick off mayor → wheel → checkpoint → map
        pushScreen(screenMayorMeeting(block).root);
      }},["Continue"]));
    } else {
      body.appendChild(el("button",{class:"btn primary", onClick: () => {
        // Back to map
        setActiveTab("map");
        resetStackTo(screenMap().root);
      }},["Back to Map"]));
    }

    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => {
      setActiveTab("map");
      resetStackTo(screenMap().root);
    }},["Close"]));

    return s;
  }

  function starsEl(n){
    const wrap = el("span", { class:"stars" });
    for(let i=0;i<3;i++){
      wrap.appendChild(document.createTextNode(i < n ? "⭐" : "☆"));
    }
    return wrap;
  }

  function screenDefeat(block, zone){
    const s = screen("Defeat!", "You ran out of hearts.");
    const body = s.body;

    body.appendChild(el("div",{class:"card"},[
      el("div",{style:"font-weight:1000"},["Try again!"]),
      el("small",{class:"help"},["Hearts reset to 5 on retry."])
    ]));

    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn primary", onClick: () => {
      // Close defeat + restart zone
      popScreen();
      startZone(block, zone);
    }},["Retry zone"]));

    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => {
      setActiveTab("map");
      resetStackTo(screenMap().root);
    }},["Back to Map"]));

    return s;
  }

  function screenMayorMeeting(block){
    const s = screen("Mayor Meeting", "Great work, Waste Warrior!");
    const body = s.body;

    body.appendChild(el("div",{class:"card"},[
      el("div",{style:"font-weight:1000"},["Mayor says:"]),
      el("div",{style:"margin-top:8px; font-weight:900; line-height:1.4; color: var(--muted)"},[
        "“Your actions help keep Freetown clean. Keep learning and lead by example!”"
      ])
    ]));

    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn primary", onClick: () => {
      pushScreen(screenLuckyWheel(block).root);
    }},["Spin Lucky Wheel"]));

    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => popScreen()},["Back"]));

    return s;
  }

  function screenLuckyWheel(block){
    const s = screen("Lucky Wheel", "1 spin per block completion.");
    const body = s.body;

    const already = G.wheelSpins.has(block.id);
    const wheel = el("div",{class:"card"},[
      el("div",{style:"font-weight:1000"},["Spin for a prize 🎡"]),
      el("small",{class:"help"},[already ? "Already spun for this block." : "Tap spin to win bonus points."]),
      el("div",{style:"height:12px"}),
    ]);

    const prizeEl = el("div",{style:"font-family:'Lilita One',cursive; font-size: clamp(18px,5vw,22px); color: var(--gold);"},["—"]);
    wheel.appendChild(prizeEl);

    const spinBtn = el("button",{class:"btn primary", disabled: already ? true : null, onClick: () => {
      if(G.wheelSpins.has(block.id)) return;
      AudioFX.wheel();
      const prizes = [
        { label:"+50 💎", points: 50 },
        { label:"+100 💎", points: 100 },
        { label:"+150 💎", points: 150 },
        { label:"+200 💎", points: 200 },
        { label:"+1 Streak Boost", streak: 1 }
      ];
      const pick = prizes[Math.floor(Math.random()*prizes.length)];
      G.wheelSpins.add(block.id);
      if(pick.points){
        G.points += pick.points;
      }
      if(pick.streak){
        G.streak += pick.streak;
        G.bestStreak = Math.max(G.bestStreak, G.streak);
      }
      prizeEl.textContent = pick.label;
      updateHUD();
      showToast("Prize unlocked!");
      spinBtn.setAttribute("disabled","true");
    }},["Spin"]);

    wheel.appendChild(spinBtn);
    body.appendChild(wheel);

    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn primary", onClick: () => {
      pushScreen(screenPhaseCheckpoint(block).root);
    }},["Continue"]));

    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn ghost", onClick: () => popScreen()},["Back"]));

    return s;
  }

  function screenPhaseCheckpoint(block){
    const s = screen("Phase Checkpoint", "Rewards depend on your phase score.");
    const body = s.body;

    // Determine which checkpoint to show (based on blocks cleared)
    const blocksClearedCount = G.blockCleared.size;
    const zonesCleared = G.zonesCleared.size;

    // Phase unlock thresholds: 12 / 18 / 24 zones (as per spec)
    const phase = computePhase(zonesCleared);
    if(phase === 0){
      body.appendChild(el("div",{class:"card"},[
        el("div",{style:"font-weight:1000"},["No checkpoint yet"]),
        el("small",{class:"help"},["Clear more zones to reach the next phase certificate."])
      ]));
      body.appendChild(el("div",{style:"height:10px"}));
      body.appendChild(el("button",{class:"btn primary", onClick: () => { setActiveTab("map"); resetStackTo(screenMap().root); }},["Back to Map"]));
      return s;
    }

    const blocksForPhase = phase === 1 ? 4 : phase === 2 ? 6 : 8;
    const total = totalScoreUpToBlocks(blocksForPhase);
    const max = phaseMax(phase);
    const t = phaseTier(phase, total);

    G.phaseResults[phase] = { phase, total, max, tier: t.tier, pct: t.pct };

    // Bonus points per spec (simplified, using tier mapping)
    let bonus = 0;
    if(phase === 1 && t.tier === "Silver") bonus = 500;
    if(phase === 1 && t.tier === "Gold") bonus = 1000;
    if(phase === 2 && t.tier === "Silver") bonus = 1000;
    if(phase === 2 && t.tier === "Gold") bonus = 2000;

    // Phase 3 physical rewards are eligibility only (no extra points here)
    if(bonus){
      G.points += bonus;
      showToast(`Phase bonus +${bonus} 💎`);
      updateHUD();
    }

    evaluateBadges();

    const title =
      phase === 1 ? "Phase 1 Certificate (Blocks 1–4)" :
      phase === 2 ? "Phase 2 Certificate (Blocks 1–6)" :
      "Completion Certificate (All Blocks)";

    const rewardText = phaseRewardsText(phase, t.tier);

    body.appendChild(el("div",{class:"card"},[
      el("div",{style:"font-weight:1000"},[title]),
      el("div",{style:"margin-top:8px", class:"kv"},[
        el("div",{class:"k"},["Score"]),
        el("div",{class:"v"},[`${total} / ${max}`])
      ]),
      el("div",{style:"margin-top:6px", class:"kv"},[
        el("div",{class:"k"},["Tier"]),
        el("div",{class:"v"},[t.label])
      ]),
      el("small",{class:"help", style:"margin-top:8px"},[rewardText])
    ]));

    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn primary", onClick: () => { setActiveTab("map"); resetStackTo(screenMap().root); }},["Back to Map"]));
    body.appendChild(el("div",{style:"height:10px"}));
    body.appendChild(el("button",{class:"btn", onClick: () => { setActiveTab("dashboard"); resetStackTo(screenDashboard().root); }},["View Dashboard"]));

    return s;
  }

  function phaseRewardsText(phase, tier){
    if(phase === 1){
      if(tier === "Gold") return "Gold: Certificate + 1000 bonus points + Gift eligible.";
      if(tier === "Silver") return "Silver: Certificate + 500 bonus points.";
      if(tier === "Bronze") return "Bronze: Phase 1 Certificate.";
      return "Below Bronze: keep playing to improve your score.";
    }
    if(phase === 2){
      if(tier === "Gold") return "Gold: Certificate + 2000 bonus points + Gift eligible.";
      if(tier === "Silver") return "Silver: Certificate + 1000 bonus points.";
      if(tier === "Bronze") return "Bronze: Phase 2 Certificate.";
      return "Below Bronze: keep playing to improve your score.";
    }
    if(phase === 3){
      if(tier === "Diamond") return "Diamond: CASH PRIZE eligibility (wallet credit in production).";
      if(tier === "Gold") return "Gold: Full gift package eligibility.";
      if(tier === "Silver") return "Silver: SCS T-Shirt eligibility.";
      if(tier === "Bronze") return "Bronze: Completion certificate.";
      return "Below Bronze: replay zones to increase stars and score.";
    }
    return "";
  }

  // ----------------------------
  // Utilities
  // ----------------------------
  function shuffle(arr){
    for(let i=arr.length - 1; i>0; i--){
      const j = Math.floor(Math.random() * (i+1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function resetGame(){
    G.user = { name:"", phone:"" };
    G.xp = 0;
    G.points = 0;
    G.bestStreak = 0;
    G.streak = 0;
    G.monstersSlain = 0;
    G.zonesCleared = new Set();
    G.blockCleared = new Set();
    G.zoneScores = new Map();
    G.badges = new Set();
    G.wheelSpins = new Set();
    G.feedback = [];
    G.phaseResults = { 1: null, 2: null, 3: null };
    G.active = { blockId:null, zoneId:null, mode:null, hearts:5, startedAt:0, quiz:null, sort:null, tf:null, scenario:null };
    updateHUD();
  }

  // ----------------------------
  // Boot
  // ----------------------------
  function boot(){
    updateHUD();
    setActiveTab("map");

    // Start at splash or map depending on registration
    const first = screenSplash().root;
    resetStackTo(first);

    // Service worker (optional). Only works on https or localhost (won’t run from file://).
    const isLocalhost = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    const isSecure = location.protocol === "https:" || isLocalhost;
    if(isSecure && ("serviceWorker" in navigator)){
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  // Hook end-of-zone: if boss, we already push zone complete, user continues into mayor flow.
  // We still handle back-to-map from zone complete.

  // Override endZone to insert boss flow after zone complete
  const _endZone = endZone;
  endZone = function(args){
    _endZone(args);
  };

  // Intercept Zone Complete continue for boss: already done by button.

  boot();
})();
