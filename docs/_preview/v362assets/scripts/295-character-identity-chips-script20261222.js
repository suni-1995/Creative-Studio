
(function(){
  'use strict';
  if(window.csCharacterIdentityLayout) return;

  /* 그룹·태그 칩 줄(상세 스택의 직접 자식 .chips)을 초상화 왼쪽 글 칸 안 이름·나이 아래로 합친다. */
  function buildCharacterIdentityLayout(charId){
    const card=document.getElementById('modalCard'); if(!card) return;
    const tabs=card.querySelector('[data-character-profile-tabs]');
    if(!tabs||String(tabs.dataset.characterId)!==String(charId)) return;
    const stack=tabs.closest('.stack'); if(!stack) return;
    const head=[...stack.children].find(el=>el.classList&&el.classList.contains('detailHead')); if(!head) return;
    const main=[...head.children].find(el=>el.tagName==='DIV'&&el.querySelector('.detailTitle')); if(!main) return;
    head.classList.add('characterDetailHead');
    main.classList.add('characterHeadMain');
    const rows=[];
    for(const el of [...stack.children]){
      if(el===tabs) break;
      if(el.classList&&el.classList.contains('chips')) rows.push(el);
    }
    let row=main.querySelector('.charProfileIdentityRow');
    if(rows.length){
      if(!row){
        row=document.createElement('div');
        row.className='charProfileIdentityRow';
        row.dataset.characterIdentityChips='1';
        row.setAttribute('aria-label','그룹과 태그');
        main.appendChild(row);
      }
      for(const chips of rows){
        for(const child of [...chips.children]) row.appendChild(child);
        chips.remove();
      }
    }else if(row&&!row.children.length){
      row.remove();
    }
  }

  const prevViewDocIdentity=window.viewDoc;
  window.viewDoc=async function(kind,id){
    const result=await prevViewDocIdentity.apply(this,arguments);
    try{ if(kind==='characters') buildCharacterIdentityLayout(id); }catch(_){ }
    return result;
  };

  window.csCharacterIdentityLayout={buildCharacterIdentityLayout};
})();
