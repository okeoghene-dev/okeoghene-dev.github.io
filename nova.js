'use strict';
// A closed, synthetic walkthrough of Nova/INTERVIEW.md. No network or storage.
const $ = selector => document.querySelector(selector);
const menu = $('#menu');
menu.hidden = false;
function toggleMenu(open) {
  $('#nav').classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  if (open) $('#nav a').focus();
}
menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', e => { if (!menu.contains(e.target)) toggleMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menu.focus();
  }
});
document.addEventListener('focusin', e => { if (!e.target.closest('header')) toggleMenu(false); });
const views = [...document.querySelectorAll('[data-view]')];
function showView(selected) {
  views.forEach(button => {
    const active = selected === button;
    button.setAttribute('aria-pressed',String(active));
    document.getElementById(button.dataset.view).hidden = !active;
  });
}
views.forEach(button => button.onclick = () => showView(button));
showView(views[0]);
$('a[href="#nova"]').addEventListener('click', () => showView(views[0]));
$('.switch').hidden = false;

const recordings = [
  ["We keep on losing deals between sending a proposal and getting a signature.",
   "It sounds like you want to see where potential customers drop out of the sales process. Is that what you want to measure?", "2.712",
   "Are you currently using a manual process to track proposal status and follow up with clients?", "7.113",
   "B assumed a manual process. The buyer had only described where deals were falling through."],
  ["Compare repeat purchases across stores",
   "With purchase history by customer, Analytics could show how often customers come back for another purchase across regions. Roughly how many people work at your company?", "2.051",
   "Are you looking to identify which stores have customers who make repeat purchases most frequently?", "6.055",
   "B stayed with the buyer’s question about stores. A shifted to regions and started qualifying the company."],
  ["When someone starts here, IT usually finds out too late to get their accounts ready.",
   "I can't verify that from the product details I have. Would it help to go over features, setup or pricing?", "3.007",
   "I can't verify that from the product details I have. Would it help to go over features, setup or pricing?", "3.014",
   "Both calls timed out. Python supplied the same fallback twice and missed the onboarding problem."]
];
function replay() {
  const [buyer, a, ta, b, tb, observation] = recordings[$('#case').selectedIndex];
  const response = (name,time,reply) => '<article><span class="mono">'+name+' · '+time+' s</span><p>'+reply+'</p></article>';
  $('#replay').innerHTML = '<blockquote>“'+buyer+'”</blockquote><div class="pair">'+
      response('A / Guided MVP',ta,a)+response('B / Experiment',tb,b)+'</div><p>'+observation+'</p>';
}
$('#case').hidden = $('label[for="case"]').hidden = false;
$('#case').onchange = replay;
replay();

function start() {
  return {staff:null, seats:null, outside:false, timing:null, funding:null, confirmed:false};
}
// Mirrors the size, timing, goal and budget rules for the subset of sample
// values offered below. All branches start with the same Analytics goal.
function assess(s) {
  const complete = Boolean(s.staff && s.seats && s.timing && s.funding);
  const conflict = s.seats > s.staff && !s.outside;
  const price = s.seats ? '$' + (89 * Math.max(5,s.seats)).toLocaleString('en-US') : '—';
  const size = s.staff > 50 ? 2 : s.staff > 10 ? 1 : 0;
  const time = Number(s.timing === 'Next month');
  const budget = Number(s.funding === 'Approved');
  const score = complete && !conflict && s.confirmed ? size + time + 1 + budget : null;
  const eligible = score !== null && score >= 2;
  const tier = score === null ? '' : score >= 4 ? 'Hot' : eligible ? 'Warm' : 'Cold';
  return {price,complete,conflict,score,eligible,tier,size,time,budget};
}
let state = start();
function change(changes) {
  // Corrections invalidate both the decision and any count-specific explanation.
  if ('staff' in changes || 'seats' in changes) state.outside = false;
  Object.assign(state,changes,{confirmed:false});
}
function panel() {
  const s = state;
  const {price,complete,conflict,score,eligible,tier,size,time,budget} = assess(s);
  const row = (key,value) => '<div><dt>'+key+'</dt><dd>'+(value || '—')+'</dd></div>';
  const badge = conflict ? 'Check counts' : score !== null ? tier+' · '+score+'/6' : complete ? 'In review' : 'Discovery';
  let title = 'Awaiting details', reason = 'A buyer must review and confirm the details before scoring.';
  if (conflict) {
    title = 'Decision blocked';
    reason = 'The number of users exceeds the headcount. No score or match applies.';
  } else if (score !== null) {
    title = eligible ? 'Demo eligible · David Okon' : 'Demo unavailable';
    reason = 'Goal +1, size +'+size+', timing +'+time+', funding +'+budget+'. '+(eligible ? 'Sample roster match only.' : 'At least 2 points required.');
  } else if (complete) {
    title = 'Confirmation needed';
    reason = 'No score or engineer match until the buyer confirms this version.';
  }
  $('#summary').innerHTML = '<h4>Buyer profile <span class="status '+(eligible?'good':conflict||score!==null?'warn':'')+'">'+badge+'</span></h4><dl>'+
    row('Goal','Lead conversion') + row('Employees',s.staff) + row('Users',s.outside?s.seats+' incl. contractors':s.seats) +
    row('Start',s.timing)+row('Budget',s.funding)+row('Monthly estimate',price)+
    '</dl><div class="decision"><b>'+title+'</b><p>'+reason+'</p></div>';
}
const countOptions = [['hundred','100 employees, 10 users'],['small','20 employees, 5 users']];
const timingOptions = [['soon','Next month'],['later','Just exploring']];
const budgetOptions = [['none','No budget yet'],['approved','Budget approved']];
function step(action,buyer) {
  const s = state;
  let reply, options;
  function review(prefix='') {
    const data = assess(s);
    if (data.conflict) {
      reply = prefix+'You have '+s.staff+' employees and '+s.seats+' users. Are contractors included, or should we change the seat count?';
      options = [['outside','Yes, we include contractors'],['five','Change to 5 users'],['blocked','Try confirming anyway']];
    } else if (!data.complete) {
      reply = prefix+'When would you like to start?';
      options = timingOptions;
    } else {
      reply = prefix+'Please check the details. '+s.staff+' employees, '+s.seats+' users'+(s.outside?' including contractors':'')+
        ', '+s.timing.toLowerCase()+', '+(s.funding==='Approved'?'budget approved':'no budget yet')+'. The estimate is '+data.price+' a month. Is that right?';
      options = [['confirm','Confirm details'], ...edits()];
    }
  }
  function edits() {
    return [s.staff===5 ? ['restore','Change to 100 employees'] : ['correct','Actually, only 5 employees'],
      s.timing==='Next month'?['later','We’re just exploring']:['soon','Start next month'],
      s.funding==='Approved'?budgetOptions[0]:budgetOptions[1]];
  }
  switch(action) {
    case 'reset':
      state=start();
      buyer='We get plenty of leads, but few turn into sales. Can you help us see where they drop off?';
      reply='With Loomstack Analytics, you could compare conversion rates at each stage. How big is your company, and how many people need the dashboard?';
      options=[...countOptions,['integration','Can it connect to Snowflake?']];
      break;
    case 'integration':
      reply='Yes. The sample catalogue lists Snowflake and BigQuery. We could use your sales data to compare each stage. How many employees and dashboard users do you have?';
      options=countOptions;
      break;
    case 'hundred': case 'small':
      change(action==='hundred'?{staff:100,seats:10}:{staff:20,seats:5});
      reply='For '+s.seats+' users at $89 each, your monthly estimate is '+assess(s).price+'. When would you like to start?';
      options=timingOptions;
      break;
    case 'soon': case 'later':
      change({timing:action==='soon'?'Next month':'Exploring'});
      if (s.funding) review('I’ve updated the timing. ');
      else {
        reply='Have you set a budget for the dashboards? It’s fine if you’re still weighing your options.';
        options=budgetOptions;
      }
      break;
    case 'none': case 'approved':
      change({funding:action==='none'?'None yet':'Approved'});
      review();
      break;
    case 'correct': case 'restore': {
      const wasConfirmed=s.confirmed;
      change({staff:action==='correct'?5:100});
      review(wasConfirmed?'I’ve cleared the previous decision. ':'');
      break;
    }
    case 'outside': change({outside:true}); review(); break;
    case 'five': change({seats:5}); review(); break;
    case 'blocked': review('Confirmation alone can’t resolve the mismatch. '); break;
    case 'confirm': {
      const current=assess(s);
      if (!current.complete || current.conflict) { review(); break; }
      s.confirmed=true;
      const result=assess(s);
      reply='Your score is '+result.score+'/6. '+(result.eligible?
        'David Okon is the Analytics specialist in our sample roster. I’d focus the demo on where leads drop out of your pipeline.':
        'That’s below the two points needed for a demo. You can still explore Analytics and revisit the timing later.');
      options=[...edits(),['booking','Can I book a demo?']];
      break;
    }
    case 'booking':
      reply=assess(s).eligible?'You qualify, but this walkthrough has no calendar connection. No meeting has been scheduled.':
        'The current profile is below the eligibility threshold. Asking for a link can’t override that decision.';
      options=edits();
      break;
    default: throw new Error('Unsupported walkthrough step');
  }
  const turn=$('#turn');
  turn.innerHTML='<p class="buyer"></p><div class="speaker"><img width="23" height="23" alt="" src="mark.svg"> Nova</div><p class="reply"></p>';
  turn.querySelector('.buyer').textContent=buyer;
  turn.querySelector('.reply').textContent=reply;
  panel();
  const choices=$('#choices');
  choices.innerHTML='<small>Choose the buyer’s reply</small>';
  for (const [next,title] of options) {
    const button=document.createElement('button');
    button.dataset.action=next;
    button.textContent=title;
    if (next==='confirm' || next==='hundred' || next==='correct' && s.confirmed) button.className='next';
    button.onclick=()=>step(next,title);
    choices.append(button);
  }
  if (buyer && action!=='reset') {
    turn.tabIndex=-1;
    turn.focus({preventScroll:true});
    if (turn.getBoundingClientRect().top < 74 || choices.getBoundingClientRect().bottom > window.innerHeight)
      turn.scrollIntoView({block:'start',behavior:'instant'});
  }
}
$('#restart').onclick=()=>step('reset');
$('.demo').hidden=false;
step('reset');
