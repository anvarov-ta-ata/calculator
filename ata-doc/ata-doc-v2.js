(function(){
"use strict";
const $=id=>document.getElementById(id),en=()=>typeof appLang!=="undefined"&&appLang==="en",L=(a,b)=>en()?b:a;
const root=$("v_ata_doc");if(!root)return;
const base=new URL('./ata-doc/',location.href);
const modes=[
["merge","Объединить PDF","Merge PDFs"],["extract","Извлечь страницы","Extract pages"],["split","Разделить по страницам (ZIP)","Split into single pages (ZIP)"],["delete","Удалить страницы","Delete pages"],["rotate","Повернуть страницы","Rotate pages"],["images","Фото → PDF","Images → PDF"],["sign","Графическая подпись","Graphic signature"],["watermark","Водяной знак","Watermark"],["compress","Оптимизация размера PDF","Optimize PDF size"],["docx","PDF → Word (структура и OCR)","PDF → Word (layout and OCR)"],["xlsx","PDF → Excel (таблицы и OCR)","PDF → Excel (tables and OCR)"],["ocr_docx","Скан / фото → Word (OCR)","Scan / photo → Word (OCR)"],["ocr_txt","Скан / фото → текст (OCR)","Scan / photo → text (OCR)"]];
let mode="merge",files=[],signature=null,busy=false,result=null,libPromise=null,pjsPromise=null,opened=false;
const make=(tag,txt,parent,cls)=>{let e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;if(parent)parent.appendChild(e);return e;};
const label=(p,t)=>make("label",t,p);
const field=(p,id,t,v,type="text")=>{let l=label(p,t),i=make("input",null,l);i.id=id;i.type=type;i.value=v;return i;};
const btn=(p,t,fn,cls="btn btn-outline doc-action")=>{let b=make("button",t,p,cls);b.type="button";b.addEventListener("click",fn);return b;};
const fail=(a,b)=>{throw Error(L(a,b))};
const modeLabel=()=>{let m=modes.find(x=>x[0]===mode);return L(m[1],m[2]);};
const size=n=>n<1024?n+" B":n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(2)+" MB";
const spec={
 merge:["Выберите несколько PDF и расположите в нужном порядке. Закладки, формы и интерактивные элементы могут не перенестись.","Choose multiple PDFs and order them. Bookmarks, forms and interactive items may not be retained."],
 extract:["Укажите номера и диапазоны страниц, например 1,3-5. Порядок ввода сохраняется.","Enter page numbers and ranges, e.g. 1,3-5. Entered order is retained."],
 split:["Каждая страница будет отдельным PDF внутри ZIP.","Each page becomes a separate PDF inside a ZIP."],
 delete:["Укажите страницы, которые нужно удалить. Остальные сохранятся в исходном порядке.","Enter pages to remove. Remaining pages retain their original order."],
 rotate:["Укажите страницы (пусто — все) и угол поворота по часовой стрелке.","Enter pages (blank means all) and a clockwise angle."],
 images:["Выберите JPG, PNG или WebP. Каждое фото — отдельная страница A4, без обрезки.","Choose JPG, PNG or WebP. Each image gets its own uncropped A4 page."],
 sign:["Нарисуйте подпись или загрузите PNG/JPG. Это графическое изображение, не электронная подпись. Укажите страницу и положение.","Draw a signature or choose a PNG/JPG. This is a graphic, not a digital signature. Choose page and position."],
 watermark:["Текстовый полупрозрачный знак на каждой странице, включая кириллицу.","A translucent text mark on every page, including Cyrillic."],
 compress:["Перезапись PDF с объектными потоками без намеренного ухудшения качества. Если размер не уменьшился, будет сообщено об этом.","Rewrites the PDF with object streams without intentional quality loss. Reports if no size reduction is achieved."],
 docx:["Текстовые страницы читаются напрямую, сканы — через OCR. В Word восстанавливаются абзацы, заголовки, приблизительные таблицы и разделение по страницам; изображения и точная верстка не переносятся.","Text pages are read directly, scans through OCR. Word reconstructs paragraphs, headings, approximate tables and page breaks; images and exact layout are not retained."],
 xlsx:["Распознаёт текст и сканы, группирует строки и приблизительные колонки. Проверьте ячейки, особенно числа.","Recognizes text and scans and groups approximate rows and columns. Check cells, especially numbers."],
 ocr_docx:["Принудительное распознавание PDF, JPG, PNG или WebP. Для бледных сканов корректируется контраст, при выраженном наклоне строк до 4° выполняется попытка выравнивания. Числа с уверенностью ниже 75 отмечаются в списке проверки. Проверьте числа и границы столбцов в редактируемом DOCX.","Force OCR on PDF, JPG, PNG or WebP. Faint scans receive contrast adjustment. Small skew under 4° may be corrected. Numeric tokens below 75 confidence appear in a review list. Check numbers and column boundaries in the editable DOCX."],
 ocr_txt:["Распознавание PDF или фото в текстовый файл UTF-8.","Recognize PDF or photo into a UTF-8 text file."]
};
function brand(){let i=$("nav_ata_doc_label");if(i)i.innerHTML=en()?"ATA<br>DOC":"ATA<br>ДОКУМЕНТЫ";$("ata_doc_title").textContent=L("ATA ДОКУМЕНТЫ","ATA DOC");}
function status(t,err=false){let a=$("ata_doc_status");a.textContent=t;a.className="doc-caption"+(err?" doc-warn":"");}
function clearResult(){result=null;$("ata_doc_output").replaceChildren();status("");}
function lock(v){busy=v;root.querySelectorAll("input,select,button").forEach(e=>{if(e.id!=="ata_doc_back")e.disabled=v;});if(!v)$("ata_doc_run").disabled=!files.length;}
function settings(){const a=$("ata_doc_options");a.replaceChildren();let g=make("div",null,a,"doc-grid");
 if(["docx","xlsx","ocr_docx","ocr_txt"].includes(mode)){let l=label(g,L("Язык OCR","OCR language")),q=make("select",null,l);q.id="ata_doc_ocr_lang";for(const [v,a,b] of [["rus+eng","Русский + English","Russian + English"],["rus","Русский","Russian"],["eng","English","English"]]){let o=make("option",L(a,b),q);o.value=v;}make("p",L("До 25 распознаваемых страниц за запуск. Первый запуск загружает языковые модели; проверяйте распознанные числа и текст.","Up to 25 OCR pages per run. First use loads language models; verify recognized numbers and text."),a,"doc-caption");}
 if(["extract","delete","rotate"].includes(mode))field(g,"ata_doc_pages",L("Страницы (например 1,3-5)","Pages (e.g. 1,3-5)"),"");
 if(mode==="rotate"){let l=label(g,L("Поворот","Rotation")),s=make("select",null,l);s.id="ata_doc_angle";for(const n of [90,180,270]){let o=make("option",n+"°",s);o.value=n;}}
 if(mode==="sign"){
  field(g,"ata_doc_page",L("Номер страницы","Page number"),"1","number");
  field(g,"ata_doc_x",L("От левого края (%)","From left (%)"),"65","number");
  field(g,"ata_doc_y",L("От нижнего края (%)","From bottom (%)"),"10","number");
  field(g,"ata_doc_width",L("Ширина подписи (% страницы)","Signature width (%)"),"25","number");
  const c=make("canvas",null,a);c.id="ata_doc_signature";c.width=720;c.height=240;c.setAttribute("aria-label",L("Поле для подписи","Signature drawing pad"));let ctx=c.getContext("2d");ctx.strokeStyle="#17355d";ctx.lineWidth=4;ctx.lineCap="round";let drawing=false;
  const pos=e=>{let r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];};
  c.addEventListener("pointerdown",e=>{if(busy)return;e.preventDefault();c.setPointerCapture(e.pointerId);drawing=true;signature="draw";clearResult();ctx.beginPath();ctx.moveTo(...pos(e));ctx.lineTo(...pos(e));ctx.stroke();});
  c.addEventListener("pointermove",e=>{if(drawing){ctx.lineTo(...pos(e));ctx.stroke();}});for(const n of ["pointerup","pointercancel","lostpointercapture"])c.addEventListener(n,()=>{drawing=false;});
  let l=label(a,L("Или загрузите изображение подписи","Or choose signature image")),input=make("input",null,l);input.type="file";input.accept="image/png,image/jpeg,image/webp";input.addEventListener("change",()=>{signature=input.files[0]||null;clearResult();});
  btn(a,L("Очистить подпись","Clear signature"),()=>{ctx.clearRect(0,0,c.width,c.height);input.value="";signature=null;clearResult();});
 }
 if(mode==="watermark"){const w=field(g,"ata_doc_mark",L("Текст водяного знака","Watermark text"),"");w.maxLength=80;}
 a.querySelectorAll("input,select").forEach(x=>x.addEventListener("input",clearResult));
}
function drawList(){let a=$("ata_doc_files");a.replaceChildren();for(let i=0;i<files.length;i++){const f=files[i],row=make("div",null,a,"doc-file");let span=make("span",(i+1)+". "+f.name+" · "+size(f.size),row);span.title=f.name;if(files.length>1){let actions=make("div",null,row,"doc-reorder");for(const [sym,step] of [["↑",-1],["↓",1]]){let b=btn(actions,sym,()=>{let j=i+step;if(j<0||j>=files.length)return;[files[i],files[j]]=[files[j],files[i]];drawList();clearResult();},"doc-small");b.disabled=i+step<0||i+step>=files.length;}btn(actions,"×",()=>{files.splice(i,1);drawList();clearResult();},"doc-small");}}$("ata_doc_run").disabled=!files.length;}
const docHelpCommon=[["Назначение","Purpose","Работа с документами выполняется локально в браузере. Исходники сохраняются без изменений, результат скачивается отдельным файлом.","Documents are processed locally in the browser. Originals remain unchanged; the output is a separate download."],["Порядок работы","Workflow","Выберите операцию и файл или файлы. Укажите необходимые параметры, нажмите «Выполнить», дождитесь статуса и скачайте результат. Откройте скачанный документ и сравните с оригиналом.","Choose an operation and file(s). Set the required parameters, click Process, wait for the status and download the output. Open the downloaded document and compare with the original."],["OCR и качество","OCR and quality","OCR — оптическое распознавание текста. Выберите русский, английский или оба языка. Размытые сканы, мелкий текст, рукописи, сложные таблицы и фотографии с перспективой повышают число ошибок. Проверяйте символы, десятичные знаки, даты, числа и единицы. Статус показывает число обработанных и OCR-страниц, а при наличии — пустые страницы и низкую уверенность.","OCR means optical character recognition. Select Russian, English or both. Blurred scans, small text, handwriting, complex tables and perspective increase errors. Verify characters, decimals, dates, numbers and units. Status reports processed and OCR pages, and where applicable unrecognized pages and low confidence."],["Ограничения","Limits","До 20 файлов и 60 МБ суммарно, 300 страниц на операцию; до 25 OCR-страниц за запуск. При распознавании больших документов разделите их. Защищённые и повреждённые PDF могут не поддерживаться. Изменение PDF может нарушить цифровую подпись, закладки, формы и интерактивные элементы. В Word/Excel не сохраняются точная верстка и исходные изображения.","Up to 20 files, 60 MB total and 300 pages per operation; up to 25 OCR pages per run. Split large scans into parts. Protected or damaged PDFs may not be supported. Editing can invalidate digital signatures, bookmarks, forms and interactive items. Word/Excel does not retain exact layout or original images."],["Автономная работа","Offline use","Для первого запуска необходимых компонентов и языковых моделей нужен интернет. После их кэширования обработка возможна без сети; очистка кэша потребует повторной загрузки. Документы не отправляются на сервер распознавания.","Initial loading of necessary components and language models requires Internet access. Once cached, processing can work offline; clearing the cache requires reloading. Documents are not sent to an OCR server."]];
const docHelpOperation={"merge":["Объединение","Merging","Выберите минимум два PDF. Проверьте порядок файлов в списке, при необходимости переставьте их. Страницы объединяются последовательно в один PDF. Например, документы из 3 и 2 страниц дадут 5 страниц.","Choose at least two PDFs. Check their list order and reorder if needed. Pages are combined sequentially into one PDF. A 3-page and a 2-page file yield 5 pages."],"extract":["Извлечение","Extracting","Выберите один PDF. Введите номера страниц или диапазоны, например 1,3-5. В новый PDF попадут страницы 1, 3, 4, 5 в указанном порядке; повторяющиеся номера исключаются.","Choose one PDF. Enter page numbers or ranges, e.g. 1,3-5. The new PDF contains pages 1, 3, 4 and 5 in the specified order; duplicate numbers are removed."],"split":["Разделение","Splitting","Выберите один PDF. Каждая его страница сохраняется отдельным PDF внутри ZIP-архива. После скачивания распакуйте архив: page-001.pdf — первая страница, далее по порядку.","Choose one PDF. Each page is saved as a separate PDF in a ZIP. Extract the archive after downloading: page-001.pdf is the first page, and so on."],"delete":["Удаление страниц","Deleting pages","Укажите номера исключаемых страниц (например 2,4-6). Остальные сохранятся в исходном порядке. Удалить все страницы нельзя. Исходный файл не изменяется.","Specify pages to remove (e.g. 2,4-6). Remaining pages retain their source order. Removing all pages is not allowed. The original remains unchanged."],"rotate":["Поворот","Rotation","Укажите номера страниц либо оставьте поле пустым для всех страниц. Выберите 90°, 180° или 270° по часовой стрелке. Проверьте ориентацию полученного PDF.","Enter page numbers or leave blank for all. Choose 90°, 180° or 270° clockwise. Inspect the final PDF orientation."],"images":["Фото в PDF","Images to PDF","Выберите несколько JPG, PNG или WebP, проверьте порядок. Каждое изображение помещается на отдельную страницу A4 без обрезки; пропорции сохраняются. Следите за читаемостью мелких надписей.","Choose JPG, PNG or WebP images and check their order. Each image fits a separate A4 page without cropping, preserving aspect ratio. Check legibility of small text."],"sign":["Графическая подпись","Graphic signature","Нарисуйте подпись или загрузите её изображение, задайте страницу и положение в процентах от левого и нижнего краёв, а также ширину. Результат — изображение подписи в PDF, не криптографическая электронная подпись. Перед отправкой проверьте положение и полномочия подписанта.","Draw or load a signature image, specify page, distance from left and bottom edges in percent and width. This is a graphic placed in a PDF, not a cryptographic digital signature. Verify position and signatory authority before sharing."],"watermark":["Водяной знак","Watermark","Введите текст, например «Копия». Полупрозрачный текст наносится на каждую страницу. Проверьте, чтобы знак не мешал читать исходные данные.","Enter text, e.g. “Copy”. A translucent mark is applied to every page. Check that the mark does not obscure the original data."],"compress":["Оптимизация PDF","PDF optimization","Модуль перепаковывает PDF без намеренного ухудшения качества. Это не гарантированное сжатие фотографий. Если результат не меньше оригинала, доступен исходный файл. Сравните размеры и проверьте отображение.","The module rewrites the PDF without intentionally reducing quality. It is not guaranteed photo compression. If the result is not smaller, the original is offered. Compare sizes and check rendering."],"docx":["PDF в Word","PDF to Word","Для PDF с текстовым слоем текст извлекается напрямую, для сканов используется OCR. В DOCX восстанавливаются примерные абзацы, заголовки, таблицы и разделение по страницам. Это редактируемый документ, но не точная копия оформления.","Text-layer PDFs are extracted directly; scans use OCR. DOCX reconstructs approximate paragraphs, headings, tables and page breaks. The document is editable, not a pixel-perfect copy."],"xlsx":["PDF в Excel","PDF to Excel","Используется текстовый слой или OCR. Модуль группирует строки и приблизительные колонки по расположению текста; сложные или объединённые ячейки могут распознаваться неточно. Перед расчётами сверяйте каждое значимое число, столбец, единицы и тип данных.","Uses the text layer or OCR. Rows and approximate columns are grouped by text position; complex or merged cells may be inaccurate. Verify significant numbers, columns, units and cell types before calculations."],"ocr_docx":["Скан или фото в Word","Scan or photo to Word","Выберите PDF, JPG, PNG или WebP. OCR принудительно распознаёт изображение текста и формирует редактируемый DOCX. Для лучшего результата снимайте лист ровно, без бликов и размытия, выберите язык документа.","Choose PDF, JPG, PNG or WebP. Forced OCR recognizes the image text and creates an editable DOCX. For best results capture a straight, glare-free sharp image and choose the document language."],"ocr_txt":["Скан или фото в TXT","Scan or photo to TXT","Принудительный OCR создаёт обычный текстовый файл UTF-8. Подходит для копирования содержания и поиска по тексту; форматирование, изображения и исходная верстка не переносятся.","Forced OCR produces a plain UTF-8 text file. Suitable for copying and text search; formatting, images and original layout are not retained."]};
function renderDocHelp(){
 const host=$("ata_doc_help");host.replaceChildren();
 const sections=[...docHelpCommon.slice(0,2),docHelpOperation[mode],...(["docx","xlsx","ocr_docx","ocr_txt"].includes(mode)?[docHelpCommon[2]]:[]),...docHelpCommon.slice(3)];
 for(const [ru,en,bodyRu,bodyEn] of sections){make("h4",L(ru,en),host);make("p",L(bodyRu,bodyEn),host);}
}
function build(){
 brand();$("ata_doc_back").textContent=L("← МЕНЮ","← MENU");$("ata_doc_intro").textContent=L("Работа с PDF и документами на устройстве. Файлы не отправляются на сервер.","Work with PDFs and documents on your device. Files are not uploaded.");
 let sel=$("ata_doc_mode");sel.replaceChildren();for(const m of modes){let o=make("option",L(m[1],m[2]),sel);o.value=m[0];}sel.value=mode;
 $("ata_doc_mode_label").textContent=L("Операция","Operation");$("ata_doc_file_label").textContent=L("Выберите файлы","Choose files");$("ata_doc_desc").textContent=L(...spec[mode]);$("ata_doc_run").textContent=L("Выполнить","Process");$("ata_doc_clear").textContent=L("Очистить","Clear");$("ata_doc_help_title").textContent=L("ⓘ Пояснения","ⓘ Guide");
 renderDocHelp();
 let ip=$("ata_doc_input");ip.accept=mode==="images"?"image/jpeg,image/png,image/webp":["ocr_docx","ocr_txt"].includes(mode)?".pdf,application/pdf,image/jpeg,image/png,image/webp":".pdf,application/pdf";ip.multiple=["merge","images"].includes(mode);settings();drawList();clearResult();
}
async function pdfLib(){if(window.PDFLib)return window.PDFLib;if(!libPromise)libPromise=new Promise((resolve,reject)=>{let s=document.createElement("script");s.src=new URL("pdf-lib-v1.js",base).href;s.onload=()=>window.PDFLib?resolve(window.PDFLib):reject(Error("PDF library"));s.onerror=()=>reject(Error(L("Не удалось загрузить PDF-модуль. Подключитесь к интернету.","Could not load the PDF module. Connect to the internet.")));document.head.appendChild(s);}).catch(e=>{libPromise=null;throw e;});return libPromise;}
async function pdfJs(){if(!pjsPromise)pjsPromise=import(new URL("pdf-v1.mjs",base).href).then(m=>{m.GlobalWorkerOptions.workerSrc=new URL("pdf-worker-v1.mjs",base).href;return m;}).catch(e=>{pjsPromise=null;throw e;});return pjsPromise;}
function pages(s,n,all=false){if(!s.trim()){if(all)return Array.from({length:n},(_,i)=>i);fail("Укажите номера страниц.","Enter page numbers.");}let out=[];for(let t of s.split(",")){let m=t.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);if(!m)fail("Неверный диапазон страниц.","Invalid page range.");let a=Number(m[1]),b=m[2]?Number(m[2]):a;if(a<1||b<a||b>n)fail("Номер страницы вне диапазона.","Page number out of range.");for(let i=a;i<=b;i++)if(!out.includes(i-1))out.push(i-1);}return out;}
const te=new TextEncoder(),encode=s=>te.encode(s),xml=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
let crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc(b){let c=0xffffffff;for(let v of b)c=crcTable[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function zip(entries){let chunks=[],central=[],offset=0,total=0;for(let [name,v] of entries){let n=encode(name),b=typeof v==="string"?encode(v):v,c=crc(b),h=new Uint8Array(30+n.length),d=new DataView(h.buffer);d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x800,true);d.setUint32(14,c,true);d.setUint32(18,b.length,true);d.setUint32(22,b.length,true);d.setUint16(26,n.length,true);h.set(n,30);chunks.push(h,b);let k=new Uint8Array(46+n.length),e=new DataView(k.buffer);e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint32(16,c,true);e.setUint32(20,b.length,true);e.setUint32(24,b.length,true);e.setUint16(28,n.length,true);e.setUint32(42,offset,true);k.set(n,46);central.push(k);total+=k.length;offset+=h.length+b.length;}let end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,entries.length,true);d.setUint16(10,entries.length,true);d.setUint32(12,total,true);d.setUint32(16,offset,true);return new Blob([...chunks,...central,end],{type:"application/zip"});}
const X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',rel="http://schemas.openxmlformats.org/package/2006/relationships",office="http://schemas.openxmlformats.org/officeDocument/2006/relationships",ct="http://schemas.openxmlformats.org/package/2006/content-types",word="http://schemas.openxmlformats.org/wordprocessingml/2006/main",sheet="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
function officeZip(rows,kind){
 const isWord=kind==="docx",main=isWord?"word/document.xml":"xl/workbook.xml",mime=isWord?"wordprocessingml.document.main+xml":"spreadsheetml.sheet.main+xml";
 const entries=[["[Content_Types].xml",X+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/'+main+'" ContentType="application/vnd.openxmlformats-officedocument.'+mime+'"/>'+(!isWord?'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>':'')+'</Types>'],["_rels/.rels",X+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="'+main+'"/></Relationships>']];
 if(isWord){let paras=rows.map(r=>'<w:p><w:r><w:t xml:space="preserve">'+xml(r.join(" "))+'</w:t></w:r></w:p>').join("");entries.push([main,X+'<w:document xmlns:w="'+word+'"><w:body>'+paras+'<w:sectPr/></w:body></w:document>']);}
 else{const col=i=>{let s="";for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};entries.push([main,X+'<workbook xmlns="'+sheet+'" xmlns:r="'+office+'"><sheets><sheet name="PDF" sheetId="1" r:id="rId1"/></sheets></workbook>'],["xl/_rels/workbook.xml.rels",X+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],["xl/worksheets/sheet1.xml",X+'<worksheet xmlns="'+sheet+'"><sheetData>'+rows.map((r,j)=>'<row r="'+(j+1)+'">'+r.map((v,i)=>'<c r="'+col(i)+(j+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>').join("")+'</row>').join("")+'</sheetData></worksheet>']);}
 return zip(entries);
}
function textRows(items){let lines=[];for(const it of items){if(!it.str||!it.str.trim()||!it.transform)continue;let x=it.transform[4],y=it.transform[5],h=Math.max(2,Math.abs(it.height||it.transform[3]||8)),line=lines.find(a=>Math.abs(a.y-y)<Math.min(4,h*.3));if(!line){line={y,parts:[]};lines.push(line);}line.parts.push({x,w:it.width||0,t:it.str,h});}return lines.sort((a,b)=>b.y-a.y).map(l=>{let r=[],end=null;for(let p of l.parts.sort((a,b)=>a.x-b.x)){if(end===null||p.x-end>Math.max(9,p.h*.8))r.push(p.t);else r[r.length-1]+=(p.x-end>1?" ":"")+p.t;end=p.x+p.w;}return r;});}
async function extractText(f){let m=await pdfJs(),job=m.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,useSystemFonts:true,useWasm:false});try{let pdf=await job.promise;if(pdf.numPages>300)fail("Слишком много страниц.","Too many pages.");let out=[],count=0;for(let i=1;i<=pdf.numPages;i++){let p=await pdf.getPage(i),t=await p.getTextContent(),r=textRows(t.items);status(L("Чтение страницы ","Reading page ")+i+"/"+pdf.numPages);if(r.length){out.push([L("Страница ","Page ")+i],...r,[]);count+=r.reduce((n,x)=>n+x.join("").length,0);}p.cleanup();}if(!count)fail("Текстовый слой не найден. Для сканов требуется OCR.","No text layer found. Scans require OCR.");return out;}finally{await job.destroy().catch(()=>{});}}

/* ATA DOC OCR and layout reconstruction. All recognition runs in the local worker. */
let ocrScript=null;
const ocrModes=["docx","xlsx","ocr_docx","ocr_txt"];
const warnPage=()=>L("Текст не распознан — проверьте оригинал.","No text recognized — inspect the original.");
async function loadOcr(){
 if(window.Tesseract)return window.Tesseract;
 if(!ocrScript)ocrScript=new Promise((resolve,reject)=>{
  const s=document.createElement("script");s.src=new URL("ocr/tesseract-v1.js",base).href;
  s.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error("OCR module unavailable"));
  s.onerror=()=>reject(Error(L("Не удалось загрузить OCR. Для первого запуска нужен интернет.","Could not load OCR. Initial load requires internet.")));document.head.appendChild(s);
 }).catch(e=>{ocrScript=null;throw e;});
 return ocrScript;
}
function selectedLanguage(){return $("ata_doc_ocr_lang")?.value||"rus+eng";}
async function makeOcr(){
 const t=await loadOcr(),path=x=>new URL("ocr/"+x,base).href;
 let rejectErr, timer,expired=false;const failure=new Promise((_,reject)=>{rejectErr=reject;timer=setTimeout(()=>{expired=true;reject(Error(L("Превышено время загрузки OCR. Проверьте подключение и повторите.","OCR loading timed out. Check connection and retry.")));},180000);});
 const pending=t.createWorker(selectedLanguage(),1,{workerPath:path("worker-v1.js"),corePath:path("core-v1.js"),langPath:path(""),workerBlobURL:false,gzip:false,cacheMethod:"write",logger:m=>{if(m.status==="recognizing text")status(L("Распознавание текста: ","Recognizing text: ")+Math.round((m.progress||0)*100)+"%");else status(L("Подготовка OCR: ","Preparing OCR: ")+Math.round((m.progress||0)*100)+"%");},errorHandler:e=>{expired=true;rejectErr(Error(String(e)));}});
 pending.then(w=>{if(expired)w.terminate().catch(()=>{});}).catch(()=>{});
 try{const w=await Promise.race([pending,failure]);await w.setParameters({tessedit_pageseg_mode:"3",preserve_interword_spaces:"1"});return w;}finally{clearTimeout(timer);}
}
function median(a){a=a.filter(n=>Number.isFinite(n)&&n>0).sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:12;}
function positionRows(words,w,h){
 let lines=[];const normal=median(words.map(x=>x.h)),tol=Math.max(2,normal*.4);
 for(const p of words.filter(p=>p.t.trim()&&[p.x,p.y,p.w,p.h].every(Number.isFinite)).sort((a,b)=>a.y-b.y||a.x-b.x)){
  let cy=p.y+p.h/2,last=lines.slice(-3).reverse().find(l=>Math.abs(l.cy-cy)<=tol);
  if(!last||Math.abs(last.cy-cy)>tol){last={cy,items:[]};lines.push(last);}last.cy+=(cy-last.cy)/(last.items.length+1);last.items.push(p);
 }
 const rows=lines.sort((a,b)=>a.cy-b.cy).map(line=>{
  const parts=line.items.sort((a,b)=>a.x-b.x),hh=median(parts.map(x=>x.h)),cells=[];let end=-Infinity;
  for(const p of parts){let gap=p.x-end;
   if(!cells.length||gap>Math.max(hh*1.35,w*.015)){cells.push({t:p.t,x:p.x,end:p.x+p.w,bold:!!p.bold});}
   else{let c=cells[cells.length-1];c.t+=(gap>hh*.12&&!/\s$/.test(c.t)?" ":"")+p.t;c.end=Math.max(c.end,p.x+p.w);c.bold=c.bold||!!p.bold;}
   end=Math.max(end,p.x+p.w);
  }
  return {y:Math.min(...parts.map(p=>p.y)),h:hh,cells};
 });
 return {w,h,rows,normal};
}
function fromPdfText(items,viewport){
 let words=[];
 for(const a of items){
  if(!a.str||!a.str.trim()||!a.transform)continue;
  const f=a.transform,h=Math.max(2,Math.abs(a.height||Math.hypot(f[2],f[3])||10)),[x,y]=viewport.convertToViewportPoint(f[4],f[5]),ww=Math.abs(a.width||a.str.length*h*.5);
  // Large runs of spaces in a text object can indicate separate table cells.
  const chunks=[...a.str.matchAll(/\S+(?:[ \t]{1,2}\S+)*/g)];
  if(chunks.length>1){for(const m of chunks)words.push({t:m[0],x:x+ww*m.index/a.str.length,y:y-h,w:ww*m[0].length/a.str.length,h,bold:/bold/i.test(a.fontName||"")});}
  else words.push({t:a.str.trim(),x,y:y-h,w:ww,h,bold:/bold/i.test(a.fontName||"")});
 }
 return positionRows(words,viewport.width,viewport.height);
}
function fromOcr(tsv,w,h){
 const words=[];for(const line of String(tsv||"").split(/\r?\n/).slice(1)){
  const a=line.split("\t");if(a.length<12||a[0]!=="5")continue;
  const [x,y,ww,hh]=a.slice(6,10).map(Number);let t=a.slice(11).join("\t").trim();
  if(t&&ww>0&&hh>0)words.push({t,x,y,w:ww,h:hh});
 }
 return positionRows(words,w,h);
}
async function canvasForPhoto(f){
 let url=URL.createObjectURL(f);try{const im=new Image();im.src=url;await im.decode();
 if(im.naturalWidth*im.naturalHeight>50000000)fail("Слишком большое изображение.","Image too large.");
 const scale=Math.min(2,2400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas");
 c.width=Math.max(1,Math.round(im.naturalWidth*scale));c.height=Math.max(1,Math.round(im.naturalHeight*scale));
 const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);return c;
 }finally{URL.revokeObjectURL(url);}
}
// Stretch low-contrast scans only. Do not binarize fine numeric columns.

function estimateSkew(im,w,h){
 let step=Math.max(1,Math.ceil(Math.max(w,h)/850)),xs=[],ys=[];
 for(let y=step;y<h-step;y+=step)for(let x=step;x<w-step;x+=step){
 let i=(y*w+x)*4;if(im[i]+im[i+1]+im[i+2]<345){xs.push(x);ys.push(y);}
 }
 if(xs.length<250||xs.length>90000)return 0;
 let score=a=>{let bins=new Uint32Array(2*h+8),n=0,k=Math.tan(a*Math.PI/180);
 for(let i=0;i<xs.length;i++){let b=Math.round((ys[i]-xs[i]*k+w*.1)/step);if(b<bins.length)n+=2*(bins[b]++)+1;}return n;};
 let base=score(0),best=base,angle=0;
 for(let j=-16;j<=16;j++){let v=score(j/4);if(v>best){best=v;angle=j/4;}}
 return best>base*1.17&&Math.abs(angle)>=.5&&Math.abs(angle)<4?angle:0;
}
function straighten(c){
 let a=estimateSkew(c.getContext('2d').getImageData(0,0,c.width,c.height).data,c.width,c.height)*Math.PI/180;
 if(!a)return c;let out=document.createElement('canvas'),sin=Math.abs(Math.sin(a)),cos=Math.cos(a);
 out.width=Math.ceil(c.width*cos+c.height*sin);out.height=Math.ceil(c.height*cos+c.width*sin);
 let ctx=out.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,out.width,out.height);ctx.translate(out.width/2,out.height/2);ctx.rotate(-a);ctx.drawImage(c,-c.width/2,-c.height/2);return out;
}
function normalizeScan(c){
 const ctx=c.getContext('2d'),im=ctx.getImageData(0,0,c.width,c.height),a=im.data,h=new Uint32Array(256);
 for(let i=0;i<a.length;i+=4)h[(77*a[i]+150*a[i+1]+29*a[i+2])>>8]++;
 let cut=a.length/400,lo=0,hi=255,n=0;while(lo<255&&(n+=h[lo])<cut)lo++;n=0;while(hi>0&&(n+=h[hi])<cut)hi--;
 if(hi-lo<24||hi-lo>190)return;
 for(let i=0;i<a.length;i+=4){let y=(77*a[i]+150*a[i+1]+29*a[i+2])>>8;a[i]=a[i+1]=a[i+2]=(y-lo)*255/(hi-lo);}
 ctx.putImageData(im,0,0);
}
async function structuredExtract(f,force){
 let worker=null,task=null,output=[],ocrCount=0,empty=0,low=0;
 const recognize=async c=>{
  if(++ocrCount>25)fail("Для OCR не более 25 страниц за один раз. Разделите PDF на части.","OCR is limited to 25 pages per run. Split the PDF into parts.");
  if(!worker)worker=await makeOcr();let timer;
  try{
   normalizeScan(c);c=straighten(c);const work=worker.recognize(c,{}, {text:true,tsv:true});
   const result=await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(L("Распознавание страницы заняло слишком много времени.","Page OCR timed out."))),180000);})]);
   const d=result.data,layout=fromOcr(d.tsv,c.width,c.height);
   if(!layout.rows.length&&d.text?.trim())layout.rows=d.text.trim().split(/\r?\n/).filter(Boolean).map((t,i)=>({y:i*20,h:18,cells:[{t,x:0,end:c.width}]}));
   if(layout.rows.length&&Number.isFinite(d.confidence)&&d.confidence<75)low++;
   layout.uncertain=String(d.tsv||'').split(/\r?\n/).map(x=>x.split('\t')).filter(x=>x[0]==='5'&&+x[10]>=0&&+x[10]<75&&/\d/.test(x[11]||'')).map(x=>x[11]);layout.ocr=true;layout.confidence=d.confidence;return layout;
  }finally{clearTimeout(timer);c.width=1;c.height=1;}
 };
 try{
  if(/^image\//.test(f.type)||/\.(png|jpe?g|webp)$/i.test(f.name)){output.push(await recognize(await canvasForPhoto(f)));}
  else{
   const m=await pdfJs();task=m.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,useSystemFonts:true,useWasm:false});const pdf=await task.promise;
   if(pdf.numPages>300||force&&pdf.numPages>25)fail("Слишком много страниц.","Too many pages.");
   for(let i=1;i<=pdf.numPages;i++){
    status(L("Страница ","Page ")+i+"/"+pdf.numPages);let p=await pdf.getPage(i),v=p.getViewport({scale:1}),layout;
    if(!force){const t=await p.getTextContent();layout=fromPdfText(t.items,v);}
    if(force||!layout.rows.length||layout.rows.reduce((n,r)=>n+r.cells.reduce((s,c)=>s+c.t.trim().length,0),0)<8){
     let scale=Math.min(3,2400/Math.max(v.width,v.height)),vp=p.getViewport({scale}),c=document.createElement("canvas");c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
     const ctx=c.getContext("2d",{alpha:false});await p.render({canvas:c,canvasContext:ctx,viewport:vp,background:"#ffffff"}).promise;
     const r=await recognize(c);if(r.rows.length||!layout?.rows.length)layout=r;
    }
    output.push(layout);p.cleanup();
   }
  }
  for(const a of output)if(!a.rows.length){empty++;a.rows=[{y:0,h:12,cells:[{t:warnPage(),x:0,end:0}]}];}
  if(empty===output.length)fail("Не удалось распознать текст. Проверьте качество изображения и язык.","Could not recognize text. Check image quality and language.");
  return {pages:output,ocrCount,empty,low};
 }finally{if(worker)await worker.terminate().catch(()=>{});if(task)await task.destroy().catch(()=>{});}
}
function layoutBlocks(page){
 const rows=page.rows,blocks=[],tol=Math.max(page.w*.027,page.normal*1.25);
 const similar=(r,anchors)=>r.cells.length>=2&&r.cells.filter(c=>anchors.some(a=>Math.abs(a-c.x)<tol)).length>=2;
 for(let i=0;i<rows.length;){
  const r=rows[i],anchors=r.cells.map(c=>c.x);
  if(anchors.length>=2&&i+1<rows.length&&similar(rows[i+1],anchors)&&rows[i+1].y-r.y<page.normal*4){
   let group=[r],j=i+1;
   while(j<rows.length&&similar(rows[j],anchors)&&rows[j].y-rows[j-1].y<page.normal*4){
    for(const c of rows[j].cells)if(!anchors.some(a=>Math.abs(a-c.x)<tol)&&anchors.length<16)anchors.push(c.x);
    group.push(rows[j++]);
   }
   anchors.sort((a,b)=>a-b);
   const mapped=group.map(row=>{let cells=anchors.map(()=>"");for(const c of row.cells){let k=anchors.reduce((best,a,n)=>Math.abs(a-c.x)<Math.abs(anchors[best]-c.x)?n:best,0);cells[k]+=(cells[k]?" ":"")+c.t;}return cells;});
   blocks.push({kind:"table",rows:mapped,anchors});i=j;continue;
  }
  const txt=r.cells.map(c=>c.t).join("    "),x=r.cells[0].x,right=r.cells[r.cells.length-1].end,center=Math.abs((x+right)/2-page.w/2)<page.w*.08&&right-x<page.w*.85,heading=r.h>page.normal*1.25&&txt.length<150;
  const old=blocks[blocks.length-1],prev=rows[i-1];
  if(old?.kind==="paragraph"&&!old.heading&&!heading&&!old.center&&!center&&r.cells.length===1&&prev?.cells.length===1&&r.y-prev.y<page.normal*1.8&&Math.abs(x-old.x)<tol){old.text+=" "+txt;}
  else blocks.push({kind:"paragraph",text:txt,x,center,heading,bold:heading||r.cells.some(c=>c.bold),size:Math.max(9,Math.min(22,Math.round(r.h/page.normal*11)))});
  i++;
 }
 return blocks;
}
function layoutWord(pages){
 const main="word/document.xml",paragraph=(t,opts={})=>'<w:p><w:pPr>'+(opts.center?'<w:jc w:val="center"/>':'')+(opts.indent?'<w:ind w:left="'+opts.indent+'"/>':'')+'<w:spacing w:after="80"/></w:pPr><w:r><w:rPr>'+(opts.bold?'<w:b/>':'')+'<w:sz w:val="'+(opts.size||11)*2+'"/></w:rPr><w:t xml:space="preserve">'+xml(t)+'</w:t></w:r></w:p>';
 let body="";
 for(let i=0;i<pages.length;i++){
  const p=pages[i];if(i)body+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  const left=Math.min(...p.rows.flatMap(r=>r.cells.map(c=>c.x)));
  for(const b of layoutBlocks(p)){
   if(b.kind==="paragraph"){body+=paragraph(b.text,{...b,indent:b.center?0:Math.min(2400,Math.max(0,Math.round((b.x-left)/p.w*9000)))});continue;}
   const width=Math.floor(9000/b.anchors.length);
   body+='<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>'+["top","left","bottom","right","insideH","insideV"].map(x=>'<w:'+x+' w:val="single" w:sz="4" w:color="A0A0A0"/>').join("")+'</w:tblBorders></w:tblPr><w:tblGrid>'+b.anchors.map(()=>'<w:gridCol w:w="'+width+'"/>').join("")+'</w:tblGrid>'+b.rows.map(r=>'<w:tr>'+r.map(t=>'<w:tc><w:tcPr><w:tcW w:w="'+width+'" w:type="dxa"/></w:tcPr>'+paragraph(t)+'</w:tc>').join("")+'</w:tr>').join("")+'</w:tbl>'+paragraph("");
  }
 }
 return zip([["[Content_Types].xml",X+'<Types xmlns="'+ct+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],["_rels/.rels",X+'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="'+main+'"/></Relationships>'],[main,X+'<w:document xmlns:w="'+word+'"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr></w:body></w:document>']]);
}
function layoutExcel(pages){let rows=[];for(let i=0;i<pages.length;i++){rows.push([L("Страница ","Page ")+(i+1)]);for(const b of layoutBlocks(pages[i])){if(b.kind==="table")rows.push(...b.rows);else rows.push([b.text]);}rows.push([]);}return officeZip(rows,"xlsx");}
function layoutText(pages){return pages.map((p,i)=>L("Страница ","Page ")+(i+1)+"\n"+p.rows.map(r=>r.cells.map(c=>c.t).join("\t")).join("\n")).join("\n\n");}

async function imageBytes(f){let url=URL.createObjectURL(f);try{let im=new Image();im.src=url;await im.decode();if(im.naturalWidth*im.naturalHeight>30000000)fail("Слишком большое изображение.","Image too large.");let c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext("2d").drawImage(im,0,0);let b=await new Promise(r=>c.toBlob(r,"image/png"));if(!b)fail("Изображение не прочитано.","Could not read image.");return new Uint8Array(await b.arrayBuffer());}finally{URL.revokeObjectURL(url);}}
async function drawBytes(){let c=$("ata_doc_signature"),d=c.getContext("2d").getImageData(0,0,c.width,c.height).data,minX=c.width,minY=c.height,maxX=-1,maxY=-1;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(d[(y*c.width+x)*4+3]>16){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}if(maxX<0)fail("Нарисуйте подпись.","Draw a signature.");let t=document.createElement("canvas");t.width=maxX-minX+1;t.height=maxY-minY+1;t.getContext("2d").drawImage(c,minX,minY,t.width,t.height,0,0,t.width,t.height);return new Uint8Array(await (await new Promise(r=>t.toBlob(r,"image/png"))).arrayBuffer());}
function getNumber(id,min,max,integer=false){let s=$(id).value,n=Number(s);if(!s.trim()||!Number.isFinite(n)||n<min||n>max||integer&&!Number.isInteger(n))fail("Проверьте числовые параметры.","Check numeric parameters.");return n;}
function downloaded(blob,name,note){result={blob,name};let a=$("ata_doc_output");a.replaceChildren();make("p",name+" · "+size(blob.size),a,"doc-caption");btn(a,L("Скачать файл","Download file"),()=>{let u=URL.createObjectURL(blob),d=document.createElement("a");d.href=u;d.download=name;document.body.appendChild(d);d.click();d.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);},"btn btn-gold doc-action");status(note||L("Готово. Исходные файлы не изменены.","Done. Original files are unchanged."));}
async function process(){
 if(busy)return;clearResult();if(!files.length)return;
 if(files.length>20||files.reduce((s,f)=>s+f.size,0)>60*1024*1024){status(L("Не более 20 файлов и 60 МБ суммарно.","Maximum 20 files and 60 MB total."),true);return;}
 lock(true);status(L("Обработка…","Processing…"));
 try{
 if(ocrModes.includes(mode)){const r=await structuredExtract(files[0],mode==="ocr_docx"||mode==="ocr_txt");const ext=mode==="ocr_txt"?"txt":mode==="xlsx"?"xlsx":"docx";let b=ext==="docx"?layoutWord(r.pages):ext==="xlsx"?layoutExcel(r.pages):new Blob(["\ufeff",layoutText(r.pages)],{type:"text/plain;charset=utf-8"});downloaded(b,"ATA_DOC."+ext,L("Готово. Страниц: ","Done. Pages: ")+r.pages.length+L("; OCR: ","; OCR: ")+r.ocrCount+(r.empty?L("; пустых/не распознано: ","; unrecognized: ")+r.empty:"")+(r.low?L("; низкая уверенность OCR: ","; low OCR confidence: ")+r.low:"")+L(". Проверьте текст, числа и таблицы."," . Verify text, numbers and tables."));let warnings=r.pages.flatMap((p,i)=>(p.uncertain||[]).map(x=>L("Стр. ","Page ")+(i+1)+": "+x));if(warnings.length){let box=make("details","",$("ata_doc_output"),"doc-caption");make("summary",L("Проверить числа OCR: ","Review OCR numbers: ")+warnings.length,box);make("p",warnings.join(" · "),box);}return;}
 const {PDFDocument,degrees}=await pdfLib(),name="ATA_DOC.pdf";let dst;
 if(mode==="images"){dst=await PDFDocument.create();for(let f of files){let img=await dst.embedPng(await imageBytes(f)),p=dst.addPage([595.28,841.89]),scale=Math.min((595.28-32)/img.width,(841.89-32)/img.height),w=img.width*scale,h=img.height*scale;p.drawImage(img,{x:(595.28-w)/2,y:(841.89-h)/2,width:w,height:h});}}
 else{let docs=[],n=0;for(let f of files){let d=await PDFDocument.load(await f.arrayBuffer(),{updateMetadata:false});n+=d.getPageCount();if(n>300)fail("Слишком много страниц.","Too many pages.");if(!d.getPageCount())fail("Нет страниц.","No pages.");docs.push(d);}let d=docs[0],count=d.getPageCount();
 if(mode==="merge"){if(docs.length<2)fail("Выберите минимум два PDF.","Choose at least two PDFs.");dst=await PDFDocument.create();for(let p of docs)for(let q of await dst.copyPages(p,p.getPageIndices()))dst.addPage(q);}
 else if(mode==="extract"){dst=await PDFDocument.create();for(let p of await dst.copyPages(d,pages($("ata_doc_pages").value,count)))dst.addPage(p);}
 else if(mode==="split"){let entries=[];for(let i=0;i<count;i++){let p=await PDFDocument.create();p.addPage((await p.copyPages(d,[i]))[0]);entries.push(["page-"+String(i+1).padStart(3,"0")+".pdf",await p.save()]);}downloaded(zip(entries),"ATA_DOC_pages.zip");return;}
 else if(mode==="delete"){let p=pages($("ata_doc_pages").value,count);if(p.length===count)fail("Нельзя удалить все страницы.","Cannot remove every page.");for(let i of p.sort((a,b)=>b-a))d.removePage(i);dst=d;}
 else if(mode==="rotate"){let angle=Number($("ata_doc_angle").value);for(let i of pages($("ata_doc_pages").value,count,true)){let p=d.getPage(i);p.setRotation(degrees((p.getRotation().angle+angle)%360));}dst=d;}
 else if(mode==="sign"){if(!signature)fail("Подпись не задана.","Signature is missing.");let p=d.getPage(getNumber("ata_doc_page",1,count,true)-1);if(p.getRotation().angle%360!==0)fail("Для подписи сначала приведите страницу к нулевому повороту.","For signing, first set page rotation to zero.");let z=p.getCropBox(),img=await d.embedPng(signature==="draw"?await drawBytes():await imageBytes(signature));let w=z.width*getNumber("ata_doc_width",1,100)/100,h=w*img.height/img.width,x=z.width*getNumber("ata_doc_x",0,100)/100,y=z.height*getNumber("ata_doc_y",0,100)/100;if(x+w>z.width||y+h>z.height)fail("Подпись выходит за границы страницы.","Signature exceeds page bounds.");p.drawImage(img,{x:z.x+x,y:z.y+y,width:w,height:h});dst=d;}
 else if(mode==="watermark"){let t=$("ata_doc_mark").value.trim();if(!t)fail("Введите текст.","Enter text.");let c=document.createElement("canvas");c.width=1200;c.height=200;let ctx=c.getContext("2d");ctx.font="bold 100px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#354963";ctx.fillText(t,600,100,1150);let img=await d.embedPng(new Uint8Array(await (await new Promise(r=>c.toBlob(r,"image/png"))).arrayBuffer()));for(let p of d.getPages()){let z=p.getCropBox(),w=Math.min(z.width*.8,z.height*3),h=w/6;p.drawImage(img,{x:z.x+(z.width-w)/2,y:z.y+(z.height-h)/2,width:w,height:h,opacity:.22});}dst=d;}
 else dst=d;
 }
 let b=await dst.save({useObjectStreams:true});if(mode==="compress"&&b.length>=files[0].size){status(L("Размер не уменьшился; сохранён исходный файл без изменений.","No size reduction; original file left unchanged."));downloaded(files[0],"ATA_DOC_original.pdf",L("Размер не уменьшился. Доступен оригинал.","No size reduction. Original is available."));return;}
 downloaded(new Blob([b],{type:"application/pdf"}),name,mode==="compress"?L("Размер: ","Size: ")+size(files[0].size)+" → "+size(b.length):undefined);
 }catch(e){status(L("Не удалось обработать файл: ","Unable to process file: ")+(e?.message||String(e)),true);}finally{lock(false);}
}
$("ata_doc_mode").addEventListener("change",e=>{mode=e.target.value;files=[];signature=null;$("ata_doc_input").value="";build();});
$("ata_doc_input").addEventListener("change",e=>{files=Array.from(e.target.files||[]);drawList();clearResult();});
$("ata_doc_clear").addEventListener("click",()=>{files=[];signature=null;$("ata_doc_input").value="";build();});
$("ata_doc_run").addEventListener("click",process);
window.ataOpenDoc=()=>{nav("v_ata_doc");if(!opened){opened=true;build();}else brand();};
$("lang_toggle_btn")?.addEventListener("click",()=>setTimeout(()=>{brand();if(opened&&!busy){signature=null;build();}},0));
brand();
if(window.MANUAL)for(const k of ["ru","en"]){let e=k==="en";window.MANUAL[k].push({icon:"📄",title:e?"ATA DOC":"ATA ДОКУМЕНТЫ",body:e?["Select an operation and local files. Merge/reorder, extract, split, delete, rotate, convert images, add a graphic signature or watermark, optimize size, or extract text into DOCX/XLSX.","Files stay on the device. Initial component loading requires the network, then cached components can work offline. Limits: 60 MB, 20 files, 300 pages.","Word/Excel uses the text layer or local OCR with Russian/English models. It reconstructs approximate paragraphs, headings and tables; verify text and numbers. Up to 25 OCR pages per run. A graphic signature is not a digital signature; editing may invalidate existing signatures or lose interactive content. Inspect output before use."]:["Выберите операцию и локальные файлы. Объединение, извлечение и разделение, удаление и поворот страниц, фото в PDF, графическая подпись, водяной знак, оптимизация размера и извлечение текста в DOCX/XLSX.","Файлы остаются на устройстве. Компоненты сначала загружаются через интернет, затем могут работать из кэша. Ограничения: 60 МБ, 20 файлов, 300 страниц.","Word/Excel — текстовый слой или локальный OCR с русской/английской моделью. Восстанавливаются приблизительные абзацы, заголовки и таблицы; проверяйте текст и числа. До 25 OCR-страниц за запуск. Графическая подпись не является электронной подписью; редактирование может нарушить существующие подписи и интерактивные элементы. Проверьте результат перед применением."]});}
})();
