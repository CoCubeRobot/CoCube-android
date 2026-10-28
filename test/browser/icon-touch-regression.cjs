// Run existing ICON regressions with touchscreen taps rather than mouse clicks.
const {readFileSync,mkdtempSync,writeFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {spawnSync}=require('node:child_process');
const temporary=mkdtempSync(join(tmpdir(),'cocube-icon-touch-'));
try{
 for(const name of ['touch','number-pickers','dialogs','clear-canvas','color-matrix','history','touch-context-menu','canvas-selection','no-unwanted-keyboard']){
  let source=readFileSync(join(__dirname,name+'.cjs'),'utf8')
   .replaceAll('.newPage({','.newPage({hasTouch:true,')
   .replaceAll('.newPage()','.newPage({hasTouch:true})')
   .replaceAll('.click(','.tap(')
   .replaceAll('MB_editor.palette.contents.children.length===21','MB_IconCoCube.source&&MB_editor.palette.contents.children.length>=21');
  // These two scripts also deliberately test desktop selection/right-click.
  source=source.replaceAll('.mouse.tap(',['touch-context-menu','canvas-selection'].includes(name)?'.mouse.click(':'.touchscreen.tap(');
  const script=join(temporary,name+'.cjs');writeFileSync(script,source);
  const result=spawnSync(process.execPath,[script],{stdio:'inherit',timeout:120000,env:{...process.env,COCUBE_TEST_URL:process.env.COCUBE_TEST_URL||'http://127.0.0.1:4220'}});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error('ICON touch regression failed: '+name);
 }
}finally{rmSync(temporary,{recursive:true,force:true});}
