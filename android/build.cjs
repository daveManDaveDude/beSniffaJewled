const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');

module.exports=async function android(page,flags) {
  const lab=flags.includes('--lab');
  const dir=path.join(__dirname,'build',lab?'lab':'');
  const assetDir=path.join(dir,'assets');
  fs.mkdirSync(assetDir,{recursive:true});
  // Same single-file payload as the browser gift. No external resources or worker.
  const html=page.replace('<html lang="en-GB">','<html lang="en-GB" data-tv>')
    .replaceAll('localStorage.getItem(key+name)','tvStorage.getItem(key+name)')
    .replaceAll('localStorage.setItem(key+name,','tvStorage.setItem(key+name,')
    .replace('<section id="options" hidden>',tag=>read('menu.html')+tag)
    .replace('</head>',()=>'<style>'+read('tv.css')+'</style></head>')
    .replace('</body>',()=>'<script>'+read('tv.js')+'</script></body>');
  if (!html.includes('data-tv>') || !html.includes('window.tvKey=') || !html.includes('id="tvMenu"')) throw Error('TV hooks missing');
  if (!html.includes('tvStorage.getItem(') || !html.includes('tvStorage.setItem(')) throw Error('TV saves missing');
  fs.writeFileSync(path.join(assetDir,'index.html'),lab?require('./lab/prepare.cjs')(html):html);
  if (flags.includes('--prepare-only')) return;
  if (process.platform!=='win32') throw Error('Use Windows for the local Android signing workflow.');
  const base=path.join(process.env.LOCALAPPDATA,'beSinffaJewled','toolchain');
  if (!fs.existsSync(base)) throw Error('Run android/setup.ps1 first.');
  const jdk=process.env.JAVA_HOME || path.join(base,fs.readdirSync(base).filter(s=>s.startsWith('jdk-17')).sort().pop() || '');
  const sdk=process.env.ANDROID_HOME || path.join(base,'sdk');
  const tools=path.join(sdk,'build-tools','35.0.0');
  const platform=path.join(sdk,'platforms','android-35','android.jar');
  const java=name=>path.join(jdk,'bin',name+'.exe');
  const run=(tool,...args)=>execFileSync(tool,args,{cwd:dir,stdio:'inherit',windowsHide:true});
  const signer=path.join(tools,'lib','apksigner.jar');
  const temp=fs.mkdtempSync(path.join(dir,'stage-'));
  try {
    const stage=name=>path.join(temp,name);
    const images=stage('res/drawable-xhdpi');
    fs.mkdirSync(images,{recursive:true});
    fs.copyFileSync('assets/app-192.png',path.join(images,'icon.png'));
    fs.copyFileSync(path.join(__dirname,'banner.png'),path.join(images,'banner.png'));
    let manifest=path.join(__dirname,'AndroidManifest.xml');
    const sources=['GameActivity.java','Gamepad.java','PadState.java'].map(name=>path.join(__dirname,'src',name));
    if(lab) {
      manifest=stage('AndroidManifest.xml');
      const labManifest=read('AndroidManifest.xml')
        .replace('besinffajewled.tv"','besinffajewled.tv.lab"')
        .replace(/android:versionCode="\d+" android:versionName="[^"]+"/,
          'android:versionCode="4" android:versionName="8.0.3-lab.4"')
        .replace(/android:label="[^"]+"/,'android:label="Jewels 3D Test"')
        .replace('.GameActivity','.LabActivity')
        .replace('@drawable/banner','@drawable/test_banner');
      if(!labManifest.includes('package="uk.co.davemandave.besinffajewled.tv.lab"') ||
         !labManifest.includes('android:name=".LabActivity"')) throw Error('Lab must use a separate package');
      fs.writeFileSync(manifest,labManifest);
      fs.copyFileSync(path.join(__dirname,'lab','banner.xml'),path.join(images,'test_banner.xml'));
      sources.push(path.join(__dirname,'lab','LabActivity.java'));
    }
    const aapt=path.join(tools,'aapt2.exe');
    run(aapt,'compile','--dir',stage('res'),'-o',stage('resources.zip'));
    // Only ship the generated game. Ignore any local files added to the preview folder.
    fs.mkdirSync(stage('assets'));
    fs.copyFileSync(path.join(assetDir,'index.html'),stage('assets/index.html'));
    run(aapt,'link','-I',platform,'--manifest',manifest,
      '-A',stage('assets'),'-o',stage('app.apk'),stage('resources.zip'));
    fs.mkdirSync(stage('classes'));
    run(java('javac'),'-encoding','UTF-8','--release','8','-classpath',platform,'-d',stage('classes'),
      ...sources);
    run(java('jar'),'cf',stage('classes.jar'),'-C',stage('classes'),'.');
    run(java('java'),'-cp',path.join(tools,'lib','d8.jar'),'com.android.tools.r8.D8',
      '--lib',platform,'--min-api','31','--release','--output',temp,stage('classes.jar'));
    run(java('jar'),'uf',stage('app.apk'),'-C',temp,'classes.dex');
    const align=path.join(tools,'zipalign.exe');
    run(align,'-f','4',stage('app.apk'),stage('aligned.apk'));
    const signed=stage('signed.apk');
    run('powershell.exe','-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'sign.ps1'),
      '-Jdk',jdk,'-Signer',signer,'-InputApk',stage('aligned.apk'),'-OutputApk',signed,
      ...(flags.includes('--init-key')?['-CreateKey']:[]));
    run(java('java'),'-jar',signer,'verify','--verbose','--print-certs',signed);
    run(align,'-c','4',signed);
    const name=lab?'Jewels-3D-Test.apk':'beSinffaJewled-TV.apk';
    const digest=createHash('sha256').update(fs.readFileSync(signed)).digest('hex');
    fs.copyFileSync(signed,path.join(dir,name));
    fs.writeFileSync(path.join(dir,name+'.sha256'),digest+'  '+name+'\n');
    console.log('Verified '+path.relative(process.cwd(),path.join(dir,name))+'\nSHA-256 '+digest);
  } finally {
    if (path.dirname(temp)===dir && path.basename(temp).startsWith('stage-')) {
      fs.rmSync(temp,{recursive:true,force:true});
    }
  }
};
