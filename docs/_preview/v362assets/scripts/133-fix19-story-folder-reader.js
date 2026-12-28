
(function(){
  function folderItems(fid){return (db.stories||[]).filter(x=>x.project===currentProjectId&&x.folderId===fid).slice().sort((a,b)=>{
    const order=x=>x.displayOrder===null||x.displayOrder===undefined||x.displayOrder===''?999999:Number(x.displayOrder);
    return order(a)-order(b)||(a.created||0)-(b.created||0);
  });}
  window.fix19ReadStoryFolder=function(fid,startId){const arr=folderItems(fid);if(!arr.length)return alert('이 폴더에 글이 없습니다.');fix19OpenStoryReader(fid,startId||arr[0].id)};
  window.fix19OpenStoryReader=async function(fid,id){
    const arr=folderItems(fid),idx=arr.findIndex(x=>x.id===id);if(idx<0)return;
    await openLongReader('stories',id);
    const install=(tries=0)=>{const card=document.getElementById('modalCard'),footer=card?.querySelector('.fix26P2Footer');
      if(!footer){if(tries<8)setTimeout(()=>install(tries+1),60);return;}
      card.querySelector('.fix19StoryReaderNav')?.remove();
      const nav=document.createElement('div');nav.className='fix19StoryReaderNav';
      const prev=document.createElement('button'),next=document.createElement('button');
      prev.type=next.type='button';prev.textContent='← 이전 편';next.textContent='다음 편 →';next.className='primary';
      prev.disabled=idx===0;next.disabled=idx===arr.length-1;
      prev.onclick=()=>fix19OpenStoryReader(fid,arr[idx-1].id);
      next.onclick=()=>fix19OpenStoryReader(fid,arr[idx+1].id);
      nav.append(prev,next);footer.before(nav);
    };install();
  };
})();
