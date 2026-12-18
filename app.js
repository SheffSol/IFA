'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
// Preview a candidate only in the tab opened from the local design gallery.
const previewLogo = new URLSearchParams(location.search).get('logo');
if (/^(0[1-9]|10)$/.test(previewLogo)) {
  $('header .brand img').src='logos/sea-'+previewLogo+'.svg';
  $('footer .brand img').src='logos/sea-'+previewLogo+'.svg';
  $('link[rel=icon]').href='logos/sea-'+previewLogo+'-mark.svg';
}
let lang = 'ru';
let savedLang;
try{savedLang=localStorage.getItem('sea-lang')}catch{}
const tr = (ru, en) => lang === 'ru' ? ru : en;
const text = (selector, value) => { $(selector).textContent = value; };
const node = (tag, value) => {
  const el = document.createElement(tag);
  el.textContent = value;
  return el;
};
const translations = all('[data-en]').map(el => [el, el.textContent]);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// Карусель есть только на главной странице.
const {finishMotion,showSlide,schedule} = (()=>{
const hero = $('.hero');
if(!hero)return {finishMotion(){},showSlide(){},schedule(){}};
const scenes = all('.scene');
const indicators = all('.seek');
const photos = all('.panorama');
const captions = all('.heroText');
const period = 4000;
let slide = 0, drag, tick, anim, visible = false, suppressClick = false;
const indexOfSlide = i => (i+scenes.length)%scenes.length;
function indicate(index){
  indicators.forEach((button,i)=>button.setAttribute('aria-pressed',i===index));
}
function activateCaption(index){
  scenes.forEach((el,i)=>{
    if(el.inert===(i!==index) && el.hasAttribute('aria-hidden'))return;
    el.inert=i!==index;
    el.setAttribute('aria-hidden',el.inert);
  });
}
function showSlide(){
  activateCaption(slide);
  scenes.forEach((el,i)=>{
    el.classList.toggle('current',i===slide);
    el.style.opacity = el.style.zIndex = '';
    photos[i].style.transform = captions[i].style.transform = captions[i].style.opacity = '';
  });
  indicate(slide);
}
// Crossfade only the incoming photograph. The lower image stays opaque throughout.
function blend(direction,amount){
  const next=indexOfSlide(slide+direction);
  const p=Math.abs(amount);
  // Switch the interactive links as the new caption becomes visible.
  activateCaption(p<.5 ? slide : next);
  scenes[next].style.zIndex='2';
  scenes[next].style.opacity=p;
  photos[next].style.transform='translate3d('+((1-p)*direction*2.8)+'%,0,0) scale('+(1+(1-p)*.062)+')';
  photos[slide].style.transform='translate3d('+(-p*direction*1.4)+'%,0,0) scale('+(1+p*.032)+')';
  captions[slide].style.opacity=Math.max(0,1-p*2.2);
  captions[next].style.opacity=Math.min(1,Math.max(0,(p-.37)*2));
  captions[slide].style.transform='translate3d('+(-direction*p*62)+'px,0,0)';
  captions[next].style.transform='translate3d('+(direction*(1-p)*68)+'px,0,0)';
}
function schedule(){
  clearTimeout(tick);
  if(!visible || document.hidden || drag || reduced.matches)return;
  tick=setTimeout(()=>{
    if($('dialog[open]') || !$('#chat').hidden || hero.querySelector('.heroText :focus-visible'))schedule();
    else shiftSlide(1);
  },period);
}
new IntersectionObserver(([entry])=>{
  if(visible===entry.isIntersecting)return;
  visible=entry.isIntersecting;
  schedule();
},{threshold:0}).observe(hero);
document.addEventListener('visibilitychange',schedule);
reduced.addEventListener('change',()=>{finishMotion();schedule()});
function finishMotion(){
  if(!anim)return;
  cancelAnimationFrame(anim.frame);
  slide=anim.target;
  anim=null;
  showSlide();
}
function shiftSlide(direction,from=0,commit=true){
  finishMotion();
  schedule();
  if(!direction)return;
  const target=commit?indexOfSlide(slide+direction):slide;
  indicate(target);
  const start=performance.now(),duration=(from?530:820)*(commit?1-from:from)+ (from?120:0);
  anim={target};
  if(reduced.matches)return finishMotion();
  function step(now){
    const t=Math.max(0,(now-start)/duration);
    if(t>=1)return finishMotion();
    const eased=from ? 1-(1-t)**3 : t*t*(3-2*t);
    blend(direction,from+((commit?1:0)-from)*eased);
    anim.frame=requestAnimationFrame(step);
  }
  anim.frame=requestAnimationFrame(step);
}
indicators.forEach((b,i)=>b.onclick=()=>{
  if(drag)return;
  finishMotion();
  shiftSlide(i===slide ? 0 : indexOfSlide(slide+1)===i ? 1 : -1);
});
hero.addEventListener('keydown',e=>{
  if(!drag && !e.repeat && ['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    shiftSlide(e.key==='ArrowRight'?1:-1);
  }
});
hero.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0 || e.target.closest('.slider'))return;
  suppressClick=false;
  clearTimeout(tick);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,dx:0,t:performance.now(),direction:0,amount:0};
});
hero.addEventListener('dragstart',e=>e.preventDefault());
window.addEventListener('pointermove',e=>{
  if(!drag || e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.active){
    if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
    if(Math.abs(dx)<Math.abs(dy)){drag=null;schedule();return}
    finishMotion();
    drag.active=true;
    hero.setPointerCapture(e.pointerId);
    hero.classList.add('grabbing');
  }
  const direction=-Math.sign(dx);
  if(drag.direction!==direction)showSlide();
  drag.direction=direction;
  drag.dx=dx;
  drag.amount=Math.min(.98,Math.abs(dx)/Math.min(560,hero.clientWidth*.83));
  if(direction && !reduced.matches)blend(direction,drag.amount);
});
function release(e){
  if(!drag || e.pointerId!==drag.id)return;
  const {dx,active,t,amount,direction}=drag;
  drag=null;
  hero.classList.remove('grabbing');
  if(!active){schedule();return}
  suppressClick=true;
  setTimeout(()=>suppressClick=false,200);
  const swipe = Math.abs(dx)>Math.min(105,hero.clientWidth*.16) || (Math.abs(dx)>22 && performance.now()-t<260);
  shiftSlide(direction,amount,swipe && e.type==='pointerup');
}
window.addEventListener('pointerup',release);
window.addEventListener('pointercancel',release);
// On touch screens the pressed element holds the pointer first; when the carousel takes it over, that element reports a lost capture. Only the carousel's own loss ends the drag.
hero.addEventListener('lostpointercapture',e=>{if(e.target===hero)release(e)});
hero.addEventListener('click',e=>{if(suppressClick){e.preventDefault();e.stopPropagation()}},true);
let wheel=0,lastWheel=0;
hero.addEventListener('wheel',e=>{
  if(Math.abs(e.deltaX)<=Math.abs(e.deltaY) || e.ctrlKey)return;
  e.preventDefault();
  const now=performance.now();
  if(now-lastWheel>180)wheel=0;
  lastWheel=now;
  if(anim || drag || wheel===null)return;
  wheel+=e.deltaX;
  if(Math.abs(wheel)>52){shiftSlide(Math.sign(wheel));wheel=null}
},{passive:false});
return {finishMotion,showSlide,schedule};
})();
const nav = $('#nav');
const burger = $('.burger');
const mobileNav = matchMedia('(max-width:1320px)');
// Подсвечиваются только ссылки на разделы текущей страницы.
const sectionLinks = all('#nav a').filter(link=>link.getAttribute('href').startsWith('#')).map(link=>({link,section:$(link.hash)})).filter(item=>item.section);
const masthead = $('header');
let trackedSection, trackingFrame;
function trackSection(){
  trackingFrame=0;
  const line = masthead.offsetHeight + Math.min(125,innerHeight*.18);
  const atEnd = Math.ceil(scrollY+innerHeight)>=document.documentElement.scrollHeight-1;
  let current=null;
  for(const {link,section} of sectionLinks){
    if(section.getBoundingClientRect().top<=line || atEnd)current=link;
  }
  if(trackedSection===current)return;
  if(!sectionLinks.length)return;
  trackedSection?.removeAttribute('aria-current');
  current?.setAttribute('aria-current','location');
  trackedSection=current;
}
function requestTracking(){
  if(!trackingFrame)trackingFrame=requestAnimationFrame(trackSection);
}
window.addEventListener('scroll',requestTracking,{passive:true});
window.addEventListener('resize',requestTracking);
new ResizeObserver(requestTracking).observe(document.body);
function menu(open=false) {
  if(open){
    languages();
    if(!$('#chat').hidden)chatToggle(false);
    nav.scrollTop=0;
  }
  nav.classList.toggle('open',open);
  burger.setAttribute('aria-expanded',open);
}
function languages(open=false){
  if(open)menu();
  $('#langs').hidden = !open;
  $('#toggleLang').setAttribute('aria-expanded',open);
}
mobileNav.addEventListener('change',()=>menu());
burger.onclick = e=>{
  menu(!nav.classList.contains('open'));
  if(e.detail===0 && nav.classList.contains('open'))nav.querySelector('a').focus({preventScroll:true});
};
$('#toggleLang').onclick = () => languages($('#langs').hidden);
document.addEventListener('click',e => {
  if(!e.target.closest('.burger') && (!nav.contains(e.target) || e.target.closest('a')))menu();
  if(!e.target.closest('.language'))languages();
});
document.addEventListener('focusin',e=>{
  if(!masthead.contains(e.target))menu();
  if(!e.target.closest('.language'))languages();
});
document.addEventListener('keydown', e => {
  if(e.key === 'Escape'){
    if(nav.classList.contains('open')){menu();burger.focus()}
    else if(!$('#langs').hidden){languages();$('#toggleLang').focus()}
    else if(!$('#chat').hidden)chatToggle(false);
  }
});
// Примерные курсы для проверки интерфейса. До запуска заменить серверными котировками.
const rates = {USD:1,THB:34,KZT:510,RUB:90,EUR:.92,GBP:.79,CNY:7.2,UZS:12900,KGS:87,GEL:2.7,AED:3.67,INR:86};
const currency = $('#currency');
const region = Intl.DateTimeFormat().resolvedOptions().timeZone;
const zones = {'Asia/Bangkok':'THB','Asia/Almaty':'KZT','Asia/Qyzylorda':'KZT','Asia/Aqtau':'KZT','Asia/Aqtobe':'KZT','Asia/Oral':'KZT','Asia/Atyrau':'KZT','Asia/Qostanay':'KZT','Europe/Moscow':'RUB','Asia/Yekaterinburg':'RUB','Asia/Novosibirsk':'RUB','Asia/Tashkent':'UZS','Asia/Bishkek':'KGS','Asia/Tbilisi':'GEL','Asia/Dubai':'AED','Asia/Shanghai':'CNY','Europe/London':'GBP'};
if(currency)currency.value = zones[region] || 'USD';
let manualCurrency = false;
function quote(){
  if(!currency)return;
  const code = currency.value;
  const amount = Math.round(99 * rates[code]).toLocaleString(lang);
  text('.estimate', code === 'USD' ? tr('Выберите валюту для пересчёта','Choose a currency for an estimate') :
    '≈ ' + amount + ' ' + code + tr(' · тестовый курс',' · demo rate'));
}
if(currency)currency.onchange = () => { manualCurrency = true; quote(); };
const info = $('#info');
function explain(title,body,apply = true){
  text('#infoTitle',title);
  text('#info p',body);
  $('#info [data-apply]').hidden = !apply;
  info.showModal();
}
$('.privacy').onclick = () => explain(tr('Конфиденциальность','Privacy'),tr(
  'В этой локальной версии форма и чат работают только в памяти страницы. Данные не передаются на сервер. При закрытии формы поля очищаются. Перезагрузка страницы очищает историю чата. Для проверки используйте вымышленные данные.',
  'This local demo keeps the form and chat in page memory only. No data is sent to a server. Closing the form clears its fields. Reloading clears chat history. Please use fictional data.'),false);
// Внести только подтверждённые адреса и корпоративные номера.
// Телефоны — в международном формате: '+7 700 000 00 00'. Мессенджеры — полная ссылка. Почта — адрес.
const destinations = {ru:'',th:'',kz:'',whatsapp:'',telegram:'',max:'',email:''};
const channels = () => ({whatsapp:'WhatsApp',telegram:'Telegram',max:'MAX',email:tr('Электронная почта','Email'),phone:tr('Телефон','Phone')});
// Три ряда: телефоны (Россия, Таиланд, Казахстан), мессенджеры, почта и сайт.
function contacts(){
  const box = $('#contactRows');
  if(!box)return;
  box.replaceChildren();
  const names = channels();
  const row = label => {
    const el = document.createElement('div');
    el.className = 'contactRow';
    el.setAttribute('role','group');
    el.setAttribute('aria-label',label);
    box.append(el);
    return el;
  };
  const card = (parent,icon,title,note,url,action) => {
    const el = document.createElement(url?'a':'button');
    if(url){ el.href = url; if(/^https?:/.test(url)){ el.target='_blank'; el.rel='noopener noreferrer'; } }
    else el.onclick = action || (() => explain(title, tr('Этот канал ещё не подключён. Оставьте онлайн-заявку — менеджер свяжется с вами.','This channel is not connected yet. Leave an online application and a manager will contact you.')));
    const label = document.createElement('span');
    label.className = 'contactText';
    label.append(node('strong',title));
    if(note) label.append(node('small',note));
    el.append(icon,label,$('.next').cloneNode(true));
    parent.append(el);
  };
  const flag = key => { const i = node('i',''); i.className = 'flag '+key; return i; };
  const glyph = name => $('.icon.'+name).cloneNode(true);
  const phones = row(tr('Телефоны','Phone numbers'));
  for(const [key,title,code] of [['ru',tr('Россия','Russia'),'+7'],['th',tr('Таиланд','Thailand'),'+66'],['kz',tr('Казахстан','Kazakhstan'),'+7']]){
    const number = destinations[key];
    card(phones,flag(key),title,number || code,number && 'tel:'+number.replace(/[^+\d]/g,''));
  }
  const social = row(tr('Мессенджеры','Messengers'));
  card(social,glyph('chat'),names.whatsapp,'',destinations.whatsapp);
  card(social,glyph('send'),names.telegram,'',destinations.telegram);
  card(social,glyph('chat'),names.max,'',destinations.max);
  const site = row(tr('Почта и сайт','Email and website'));
  card(site,glyph('mail'),names.email,destinations.email,destinations.email && 'mailto:'+destinations.email);
  card(site,glyph('head'),tr('Чат на сайте','Website chat'),'','',() => chatToggle(true));
  card(site,glyph('form'),tr('Онлайн-заявка','Online application'),'','',apply);
}
const dialog = $('#application');
const form = $('#order');
const fields = form.elements;
let step = 0;
function contactType(){
  const type = fields.channel.value;
  const input = fields.contact;
  const email = type === 'email', tg = type === 'telegram';
  input.type = email ? 'email' : tg ? 'text' : 'tel';
  input.placeholder = email ? 'name@example.com' : tg ? '@username' : '+7 000 000 00 00';
  text('#contactLabel',email ? 'Email' : tg ? tr('Имя пользователя или телефон','Username or phone') : tr('Номер с кодом страны','International phone number'));
  input.removeAttribute('pattern');
  input.setCustomValidity('');
}
function validateContact(){
  const input = fields.contact;
  const value = input.value.trim();
  const valid = fields.channel.value === 'email' || (fields.channel.value === 'telegram' && /^@?[a-zA-Z][\w]{4,31}$/.test(value)) || /^\+\d{7,15}$/.test(value.replace(/[\s()-]/g,''));
  input.setCustomValidity(valid ? '' : tr('Проверьте формат контакта','Check contact format'));
}
fields.channel.onchange = () => { fields.contact.value = ''; contactType(); };
fields.contact.oninput = validateContact;
function showStep(i){
  step = i;
  const titles = tr(['Данные о поездке','Контактные данные','Проверьте заявку','Проверка завершена'],['Trip details','Contact details','Review your request','Review complete']);
  text('#stage',i < 3 ? tr('Шаг ','Step ') + (i+1) + tr(' из 3',' of 3') : tr('Демоверсия','Demo'));
  text('#applyTitle',titles[i]);
  form.hidden = i === 3;
  $('#done').hidden = i !== 3;
  all('.page').forEach((page,j)=>{
    page.hidden = j !== i;
    page.querySelectorAll('input,select,textarea').forEach(input=>input.disabled = page.hidden);
  });
  $('.back').hidden = !i;
  text('.forward span',i === 2 ? tr('Завершить проверку','Finish review') : tr('Продолжить','Continue'));
  if(i === 2){
    const review = $('#review');
    review.replaceChildren();
    for(const field of form.querySelectorAll('input,select,textarea')){
      const value = field.tagName === 'SELECT' ? field.selectedOptions[0].text : field.value.trim();
      if(value) review.append(node('dt',field.labels[0].firstElementChild.textContent),node('dd',value));
    }
  }
  dialog.scrollTop = 0;
  if(dialog.open) (dialog.querySelector('.page:not([hidden]) input') || (i===3 ? $('.closeBtnText') : $('.forward'))).focus();
}
function apply(){
  if(info.open) info.close();
  chatToggle(false);
  form.reset();
  contactType();
  showStep(0);
  dialog.showModal();
  fields.country.focus();
}
all('[data-apply]').forEach(b=>b.onclick = apply);
$('.back').onclick = () => showStep(step-1);
form.onsubmit = e => {
  e.preventDefault();
  if(step === 1) {
    validateContact();
    if(!form.reportValidity())return;
  }
  if(step === 0 && currency && !manualCurrency) {
    const code = {KZ:'KZT',TH:'THB',RU:'RUB'}[fields.location.value];
    if(code) {currency.value = code;quote();}
  }
  showStep(step+1);
};
all('.closeBtn,.closeBtnText').forEach(b=>b.onclick=()=>b.closest('dialog').close());
dialog.onclose = ()=> {form.reset();$('#review').replaceChildren();};
function chatToggle(open){
  $('#chat').hidden = !open;
  $('#launcher').hidden = open;
  $('.supportBtn').setAttribute('aria-expanded',open);
  if(open) $('#ask input').focus();
}
all('[data-chat]').forEach(btn=>btn.onclick=()=>chatToggle($('#chat').hidden));
function bubble(message, mine=false){
  const history = $('#history');
  const p = node('p',message);
  if(mine) p.className='mine';
  history.append(p);
  history.scrollTop = history.scrollHeight;
}
function answer(q){
  bubble(q,true);
  let reply;
  if(/цен|стои|сколько|оплат|price|cost|pay|how much/i.test(q)) reply=tr('Перевод стоит $99 за одного водителя, в эту сумму входит печатная книжка. Доставка рассчитывается отдельно. Оплатить можно при оформлении заявки или после разговора с менеджером.','The translation costs $99 per driver, printed booklet included. Delivery is quoted separately. You can pay when you apply or after speaking to a manager.');
  else if(/полиц|idp|мву|удостовер|police|permit/i.test(q)) reply=tr('IDP от SEA — это перевод национальных прав на международные языки. Он используется только вместе с оригиналом и не заменяет государственное международное водительское удостоверение (МВУ).','The SEA IDP is a translation of your national licence into international languages. It is used only with the original and does not replace a government-issued International Driving Permit.');
  else if(/срок|врем|долго|когда|достав|получ|time|long|when|deliver/i.test(q)) reply=tr('Изготовление и получение за 1 день. Условия и стоимость доставки уточняйте у менеджера.','Made and received within 1 day. Ask your manager about delivery terms and charges.');
  else if(/документ|нужн|копи|document|need|copy/i.test(q)) reply=tr('Для заявки достаточно страны выдачи прав и контакта. Копию прав менеджер попросит позже. Не отправляйте её в этот чат.','To apply, give the country that issued your licence and a contact. Your manager will ask for a copy of the licence later. Please do not post it in this chat.');
  else if(/язык|книжк|формат|language|booklet|format/i.test(q)) reply=tr('Книжка формата A6 содержит сведения из ваших прав на международных языках: данные водителя и категории транспорта.','The A6 booklet sets out your licence details in international languages: the driver’s details and vehicle categories.');
  else if(/связ|менедж|оператор|manager|support|agent/i.test(q)) reply=tr('В демоверсии менеджер не подключён. В заявке можно выбрать удобный способ связи.','Live support is not connected in this demo. You can choose a contact method in the application.');
  else reply=tr('Я могу подсказать стоимость, срок, формат книжки и что нужно для заявки. По другим вопросам выберите «Менеджер».','I can explain the price, timing, booklet format and what you need to apply. For anything else choose Manager.');
  bubble(reply);
}
$('#ask').onsubmit = e=>{
  e.preventDefault();
  const input=$('#ask input');
  if(input.value.trim()) answer(input.value.trim());
  input.value='';
};
function initChat(){
  $('#history').replaceChildren();
  bubble(tr('Здравствуйте! Я помощник SEA. Это демочат. Чем могу помочь?','Hello! I’m the SEA assistant. This is a demo chat. How can I help?'));
  $('#ask input').placeholder=tr('Ваш вопрос','Your question');
  $('#choices').replaceChildren();
  tr(['Стоимость','Срок','Менеджер','Оформить перевод'],['Price','Timing','Manager','Apply']).forEach((item,i)=>{
    const b=node('button',item);
    b.onclick=i===3 ? apply : ()=>answer(item);
    $('#choices').append(b);
  });
}
function translate(value){
  lang=value;
  document.documentElement.lang=value;
  try{localStorage.setItem('sea-lang',value)}catch{}
  translations.forEach(([el,ru])=>el.textContent=tr(ru,el.dataset.en));
  text('#langCode',value.toUpperCase());
  nav.setAttribute('aria-label',tr('Разделы сайта','Main navigation'));
  burger.setAttribute('aria-label',tr('Меню','Menu'));
  $('#langs').setAttribute('aria-label',tr('Язык сайта','Site language'));
  all('#langs button').forEach(b=>b.setAttribute('aria-pressed',b.lang===lang));
  languages();
  const names = new Intl.DisplayNames([lang],{type:'region'});
  const codes = 'KZ RU TH BY KG UZ UA AM AZ TJ TM MD GE AE CN IN US DE GB FR TR IT ES AU KR JP ID CA IL NL PL CH BR VN MY SG'.split(' ');
  $('#countries').replaceChildren(...codes.map(c=>new Option(names.of(c),names.of(c))));
  fields.country.placeholder=tr('Выберите или введите страну','Select or enter a country');
  fields.channel.replaceChildren(...Object.entries(channels()).map(([key,label])=>new Option(label,key)));
  finishMotion(); showSlide(); schedule(); quote(); contacts(); initChat();
}
all('#langs button').forEach(b=>b.onclick=()=>translate(b.lang));
translate(savedLang==='en' ? 'en' : 'ru');
all('[data-read]').forEach(button=>button.onclick=()=>{
  const story=all('.article')[+button.dataset.read];
  story.showModal();
  story.scrollTop=0;
});
