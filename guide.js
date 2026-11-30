const toc=document.getElementById('guide-toc');
for(const section of document.querySelectorAll('.chapter')){const link=document.createElement('a');link.href='#'+section.id;link.textContent=section.querySelector('h2').textContent;toc.append(link);}
