/* Shared website compliance controls. No third-party JavaScript before opt-in. */
(function(){
  'use strict';
  var script=document.currentScript;
  var brand=script && script.dataset.brand;
  var ga=script && script.dataset.analytics;
  var chat=script && script.dataset.chat;
  var policy=brand==='px'?'/legal.html#privacy':'/privacy.html';
  var key='website-privacy-choice-v1';
  var storageOK=true;
  function read(){try{return localStorage.getItem(key);}catch(e){storageOK=false;return null;}}
  function write(v){try{localStorage.setItem(key,v);return true;}catch(e){storageOK=false;return false;}}
  function privacySignal(){return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';}
  var choice=privacySignal()?'reject':read();
  if(choice!=='accept'&&choice!=='reject')choice=null;
  var analyticsLoaded=false;
  function clearAnalyticsCookies(){
    var domains=['',location.hostname];
    var parts=location.hostname.split('.');
    if(parts.length>=2)domains.push('.'+parts.slice(-2).join('.'));
    document.cookie.split(';').forEach(function(pair){
      var name=pair.split('=')[0].trim();
      if(!/^(_ga(?:_|$)|_gid$|_gat(?:_|$)|_gcl_)/.test(name))return;
      domains.forEach(function(domain){document.cookie=name+'=; Max-Age=0; path=/'+(domain?'; domain='+domain:'')+'; SameSite=Lax; Secure';});
    });
  }
  function startAnalytics(){
    if(!ga||analyticsLoaded||choice!=='accept'||privacySignal())return;
    analyticsLoaded=true;
    window['ga-disable-'+ga]=false;
    window.dataLayer=window.dataLayer||[];
    window.gtag=function(){window.dataLayer.push(arguments);};
    window.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    window.gtag('js',new Date());
    window.gtag('config',ga,{allow_google_signals:false,allow_ad_personalization_signals:false,send_page_view:false,page_location:location.origin+location.pathname,page_referrer:'',cookie_flags:'SameSite=Lax;Secure'});
    window.gtag('event','page_view',{page_location:location.origin+location.pathname,page_referrer:''});
    var loader=document.createElement('script');
    loader.async=true;
    loader.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(ga);
    loader.referrerPolicy='no-referrer';
    document.head.appendChild(loader);
  }
  var banner,launch,settingsOpener;
  function hideBanner(){if(banner)banner.hidden=true;if(launch)launch.hidden=false;}
  function setChoice(v){
    var wasLoaded=analyticsLoaded;
    choice=privacySignal()?'reject':v;
    var saved=write(choice);
    if(choice==='reject'){
      if(ga)window['ga-disable-'+ga]=true;
      clearAnalyticsCookies();
      hideBanner();
      if(wasLoaded){location.reload();return;}
    }else{if(!saved){choice='reject';clearAnalyticsCookies();banner.querySelector('[data-wc-description]').textContent='Your browser did not save the choice, so optional analytics stays off.';banner.querySelector('[data-wc-accept]').hidden=true;banner.querySelector('[data-wc-reject]').textContent='Close';}else{startAnalytics();hideBanner();}}
    if(banner.hidden&&settingsOpener&&settingsOpener.isConnected)settingsOpener.focus();
  }
  function openSettings(button){
    settingsOpener=button||null;
    if(!ga||privacySignal()){
      if(!banner)return;
      banner.querySelector('[data-wc-description]').textContent=privacySignal()?'Your browser privacy signal disables optional analytics. No optional analytics is loaded.':'Optional analytics is currently disabled on this site/page. Essential browser storage may remember your preferences and local records.';
      banner.querySelector('[data-wc-accept]').hidden=true;
      banner.querySelector('[data-wc-reject]').textContent='Close';
      banner.hidden=false;
      banner.querySelector('[data-wc-reject]').focus();
      return;
    }
    banner.hidden=false;if(launch)launch.hidden=true;banner.querySelector('[data-wc-reject]').focus();
  }
  function elem(tag,attrs,text){
    var el=document.createElement(tag);Object.keys(attrs||{}).forEach(function(k){el.setAttribute(k,attrs[k]);});if(text)el.textContent=text;return el;
  }
  function makeBanner(){
    banner=elem('section',{class:'wc-consent',hidden:'','aria-label':'Privacy choices','aria-live':'polite'});
    banner.appendChild(elem('h2',{},'Privacy choices'));
    banner.appendChild(elem('p',{'data-wc-description':''},'Optional analytics helps us understand site visits. It stays off unless you accept. Essential storage remembers your choice. You can change it anytime.'));
    var p=elem('p');p.appendChild(elem('a',{href:policy},'Read privacy policy'));banner.appendChild(p);
    var buttons=elem('div',{class:'wc-choice'});
    var reject=elem('button',{type:'button','data-wc-reject':''},'Reject optional analytics');
    var accept=elem('button',{type:'button','data-wc-accept':''},'Accept optional analytics');
    reject.addEventListener('click',function(){if(!ga||privacySignal()){hideBanner();if(settingsOpener)settingsOpener.focus();return;}setChoice('reject');});
    accept.addEventListener('click',function(){setChoice('accept');});
    buttons.append(reject,accept);banner.appendChild(buttons);document.body.appendChild(banner);
    document.querySelectorAll('[data-wc-settings]').forEach(function(b){b.addEventListener('click',function(){openSettings(b);});});
    if(ga&&!choice&&!privacySignal())banner.hidden=false;
  }
  function makeChat(){
    if(!chat)return;
    launch=elem('button',{type:'button',class:'wc-chat','aria-haspopup':'dialog'},'Chat with Lexi');
    var d=elem('dialog',{class:'wc-dialog','aria-labelledby':'wc-chat-title'});
    d.appendChild(elem('h2',{id:'wc-chat-title'},'Start optional AI chat?'));
    d.appendChild(elem('p',{},'Lexi is an AI editorial assistant, not a real person or clinician. ElevenLabs processes messages and, if you choose voice, your microphone audio; transcripts or recordings may be retained. Do not share medical, payment, account or other sensitive information.'));
    var p=elem('p');p.appendChild(elem('a',{href:policy+'#lexi-chat'},'Chat privacy details'));d.appendChild(p);
    var buttons=elem('div',{class:'wc-choice'});
    var cancel=elem('button',{type:'button'},'Not now');
    var load=elem('button',{type:'button'},'Load Lexi chat');
    buttons.append(cancel,load);d.appendChild(buttons);
    var status=elem('p',{class:'wc-status',role:'status'});
    d.appendChild(status);
    launch.hidden=!!(banner&&!banner.hidden);
    launch.addEventListener('click',function(){if(typeof d.showModal==='function'){d.showModal();cancel.focus();}});
    cancel.addEventListener('click',function(){d.close();});
    d.addEventListener('close',function(){if(!launch.hidden)launch.focus();});
    load.addEventListener('click',function(){
      load.disabled=true;status.textContent='Loading optional chat…';
      var widget=elem('elevenlabs-convai',{'agent-id':chat});
      var loader=elem('script',{src:'https://unpkg.com/@elevenlabs/convai-widget-embed',async:'',referrerpolicy:'no-referrer'});
      loader.addEventListener('load',function(){d.close();launch.hidden=true;});
      loader.addEventListener('error',function(){widget.remove();loader.remove();status.textContent='Chat could not load. You can try again or email us.';load.disabled=false;});
      document.body.append(widget,loader);
    });
    document.body.append(launch,d);
  }
  if((brand==='px'&&!ga)||privacySignal()||choice==='reject'){if(ga)window['ga-disable-'+ga]=true;clearAnalyticsCookies();}
  makeBanner();makeChat();startAnalytics();
})();
