/* Original documentation prompts, not treatment protocols. Source URLs supplied by the APS team. */
(function(root){
'use strict';
const base='https://thepainsource.com/wp-content/uploads/2013/09/';
const fields={
 epidural:['Spinal level(s) and side','Approach / needle and endpoint','Imaging views and contrast findings','Aspiration / other safety checks','Injectate (drug, concentration, volume, total dose)'],
 catheter:['Access and catheter position / depth','Imaging and contrast findings','Aspiration / other safety checks','Catheter management / removal','Injectate (drug, concentration, volume, total dose)'],
 joint:['Joint / structure and side','Needle approach and target','Image guidance / contrast findings','Injectate (drug, concentration, volume, total dose)'],
 arthrogram:['Joint and side','Needle approach and target','Contrast / arthrogram findings','Contrast and other agents (type, volume, dose)','Further imaging arrangements'],
 block:['Target nerve(s), level(s) and side','Needle approach / target confirmation','Image guidance / contrast findings','Injectate (drug, concentration, volume, total dose)','Observed response'],
 rfa:['Target nerve(s), level(s) and side','Cannula / electrode and target confirmation','Sensory / motor testing findings (if performed)','Lesion settings and duration as performed','Pre/post-lesion agents (drug, concentration, volume, dose)'],
 sympathetic:['Target level / side','Needle approach and target confirmation','Image guidance / contrast findings','Injectate (drug, concentration, volume, total dose)','Observed physiological response'],
 disc:['Disc level(s) and approach','Needle position / imaging confirmation','Contrast / pressure / volume actually recorded','Concordant pain and imaging findings'],
 vertebral:['Vertebral level(s) and approach','Imaging and instrument placement','Balloon / cavity details (if applicable)','Cement type and volume; distribution / leakage findings'],
 scs:['Lead type, number and access level(s)','Final lead tip location and imaging','Testing / programming results','Anchoring, dressing and trial arrangements'],
 custom:['Target / side / level','Approach / guidance','Findings','Agents / devices used']
};
const groups=[
['Epidural Steroid Injections',[
 ['Cervical Interlaminar Epidural Steroid Injection','Cervical-Interlaminar-Epidural-Steroid-Injection.pdf','epidural'],
 ['Cervical Transforaminal Epidural Steroid Injection – Side lying position','Cervical-Transforaminal-Epidural-Steroid-Injection-Side-lying.pdf','epidural'],
 ['Cervical Transforaminal ESI – Supine position','Cervical-Transforaminal-Epidural-Steroid-Injection-Supine.pdf','epidural'],
 ['Thoracic Interlaminar ESI','Thoracic-Interlaminar-Epidural-Steroid-Injection.pdf','epidural'],
 ['Thoracic Transforaminal ESI','Thoracic-Transforaminal-Epidural-Steroid-Injection.pdf','epidural'],
 ['Lumbar Interlaminar Epidural Steroid Injection','Lumbar-Interlaminar-Epidural-Steroid-Injection.pdf','epidural'],
 ['Lumbar/Sacral Transforaminal ESI','Lumbar-and-Sacral-Transforaminal-Epidural-Steroid-Injection.pdf','epidural'],
 ['Caudal Epidural Steroid Injection With Fluoroscopy','CAUDAL-EPIDURAL-STEROID-INJECTION-UNDER-FLUOROSCOPY.pdf','epidural'],
 ['Caudal Epidural Steroid Injection With Fluoroscopy – With Catheter','Caudal-Epidural-Steroid-Injection-With-Catheter.pdf','catheter']
]],
['Facet Steroid Injections, Medial Branch Blocks, Radiofrequency Ablation/Neurotomy',[
 ['Cervical Facet Joint – Side lying','Cervical-Facet-Injection-Side-lying.pdf','joint'],
 ['Cervical Facet Joint – Prone','Cervical-Facet-Injection-Prone.pdf','joint'],
 ['Cervical Medial Branch Blocks – Side Lying','Cervical-Medial-Branch-Blocks-With-Fluoroscopy-Side-lying.pdf','block'],
 ['Cervical Medial Branch Blocks – Prone','Cervical-Medial-Branch-Blocks-Prone.pdf','block'],
 ['Cervical Medial Branch Radiofrequency Ablation (C-RFA)','Cervical-Medial-Branch-Radiofrequency-Ablation.pdf','rfa'],
 ['Thoracic Facet Joint Injection With Fluoroscopy','Thoracic-Facet-Injection-With-Fluoroscopy.pdf','joint'],
 ['Lumbar Facet Joint Injection With Fluoroscopy','Lumbar-Facet-Joint-Steroid-Injection-With-Fluoroscopic-Guidance.pdf','joint'],
 ['Lumbar Medial Branch Blocks (L-MBB)','Lumbar-Medial-Branch-Blocks.pdf','block'],
 ['Lumbar Medial Radiofrequency Ablation (L-RFA)','Lumbar-Medial-Branch-Radiofrequency-Ablation.pdf','rfa']
]],
['Sacroiliac Joint Injection, Blocks, Radiofrequency Ablation',[
 ['Sacroiliac Joint Injection Under Fluoroscopy','Sacroiliac-Joint-Injection.pdf','joint'],
 ['Lumbar medial branch and sacral lateral branch blocks (Sacroiliac Joint Block)','Lumbar-MBB-and-Sacral-Lateral-Branch-Blocks.pdf','block'],
 ['Lumbar medial branch and sacral lateral branch RFA (SI joint RFA)','Lumbar-MBB-and-Sacral-Lateral-Branch-Radiofrequency-Ablation.pdf','rfa']
]],
['Peripheral Joints / Bursa / Ligaments',[
 ['Glenohumeral Joint Injection','Glenohumeral-joint-injection-with-fluoroscopy.pdf','joint'],
 ['Glenohumeral Joint Arthrogram','Glenohumeral-joint-arthrogram.pdf','arthrogram'],
 ['Genicular Nerve Blocks','','block'],
 ['Genicular Nerve Radiofrequency Ablation','https://docs.google.com/document/d/1JMEf1VLHx8ffvNNkD9HlAp3uaLukS7F5sVx7QVk9znI/edit?usp=sharing','rfa'],
 ['Acromioclavicular Joint Steroid Injection','Acromioclavicular-Joint-Injection-With-Fluoroscopy.pdf','joint'],
 ['Iliolumbar Ligament Injection With Fluoroscopy','Iliolumbar-Ligament-Injection-With-Fluoroscopy.pdf','joint'],
 ['Trochanteric Bursa Injection With Fluoroscopy – Side lying position','Trochanteric-Bursa-Injection-With-Fluoroscopy.pdf','joint'],
 ['Gluteus Minimus Tendon Injection','Gluteus-Minimus-Tendon-Injection.pdf','joint'],
 ['Piriformis Muscle Injection With Fluoroscopy','Piriformis-Muscle-Injection.pdf','joint'],
 ['Hip Injection','Hip-Injection-with-fluoroscopy.pdf','joint'],
 ['Hip Arthrogram','Hip-Arthrogram.pdf','arthrogram'],
 ['Knee Injection/Arthrogram','Knee-injection-or-arthrogram.pdf','joint'],
 ['Knee Injection/Arthrogram – Synvisc One','Knee-Injection-Synvisc-One.pdf','joint']
]],
['Sympathetic and Other Nerve Blocks',[
 ['Intercostal Nerve Block','Intercostal-Nerve-Blocks.pdf','block'],
 ['Celiac Plexus Block','Celiac-Plexus-Block.pdf','sympathetic'],
 ['Lumbar Sympathetic Block','Lumbar-Sympathetic-Block.pdf','sympathetic'],
 ['Splanchnic Nerve Block','Splanchnic-Nerve-Blocks.pdf','sympathetic'],
 ['Ganglion Impar Injection / Sacrococcygeal Ligament','Ganglion-Impar-Block-Sacrococcygeal-Ligament-Injection.pdf','sympathetic']
]],
['Other Procedures',[
 ['Discography – Lumbar','Discography-Lumbar.pdf','disc'],
 ['Kyphoplasty – Lumbar or Thoracic','Kyphoplasty-Lumbar.pdf','vertebral'],
 ['Vertebroplasty – Lumbar or Thoracic','Vertebroplasty-Lumbar.pdf','vertebral'],
 ['Spinal Cord Stimulator Trial','Spinal-Cord-Stimulator-Trial.pdf','scs']
]],
['Custom',[['Custom procedure','','custom']]]
].map(([name,rows],g)=>({name,templates:rows.map(([title,url,type],i)=>({id:g+'-'+i,title,url:url?(url.startsWith('https://')?url:base+url):'',type,fields:fields[type]}))}));
root.APSProcedureTemplates=groups;
})(typeof window==='object'?window:globalThis);
