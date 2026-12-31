// Curated language support, not machine translation. Only matching keywords
// map to public guide topics; record text is returned exactly as published.
// Foreign-language messages never leave this installation in guide mode.
const LANGUAGES=Object.freeze([
 {code:'en',name:'English'},
 {code:'fr',name:'Français (French)'},
 {code:'hi',name:'हिन्दी (Hindi)'},
 {code:'gu',name:'ગુજરાતી (Gujarati)'},
]);
const messages={
 en:{guide:'Here is what the published property guide says.',ai:'I found these relevant entries in the property’s published information.',missing:'I couldn’t find a reliable answer in the published property information. You can contact reception or submit a request for help.',urgent:'If someone may be in immediate danger, contact local emergency services directly and notify on-site staff. This chat and requests are not monitored emergency channels.',private:'Please do not share passwords, identity, payment or medical records here. Ask the property team directly if you need help with private information.',human:'The property team can help with that. Use the published reception contact or open a service request for a non-urgent issue.'},
 fr:{guide:'Voici les informations correspondantes publiées par votre établissement. Les fiches ci-dessous sont affichées dans leur langue d’origine.',ai:'Voici les informations correspondantes publiées par votre établissement.',missing:'Je n’ai pas trouvé de réponse fiable dans le guide de l’établissement. Contactez la réception ou envoyez une demande d’assistance.',urgent:'En cas de danger immédiat, contactez directement les services d’urgence locaux et prévenez le personnel sur place. Cette conversation et les demandes ne sont pas des services d’urgence surveillés.',private:'Ne partagez pas vos mots de passe, documents d’identité, informations de paiement ou dossiers médicaux ici. Contactez directement l’établissement pour une aide confidentielle.',human:'L’équipe de l’établissement peut vous aider. Contactez la réception ou envoyez une demande pour un problème non urgent.'},
 hi:{guide:'आपके आवास की प्रकाशित जानकारी में ये संबंधित विवरण मिले हैं। नीचे दी गई जानकारी अपनी मूल भाषा में है।',ai:'आपके आवास की प्रकाशित जानकारी में ये संबंधित विवरण मिले हैं।',missing:'आवास की प्रकाशित जानकारी में विश्वसनीय उत्तर नहीं मिला। कृपया रिसेप्शन से संपर्क करें या सहायता अनुरोध भेजें।',urgent:'अगर किसी को तुरंत खतरा है, तो सीधे स्थानीय आपातकालीन सेवाओं से संपर्क करें और वहाँ के कर्मचारियों को सूचित करें। यह चैट और सहायता अनुरोध निगरानी वाली आपातकालीन सेवाएँ नहीं हैं।',private:'यहाँ पासवर्ड, पहचान दस्तावेज़, भुगतान या चिकित्सा संबंधी निजी जानकारी साझा न करें। निजी सहायता के लिए सीधे आवास के कर्मचारियों से संपर्क करें।',human:'आवास के कर्मचारी आपकी सहायता कर सकते हैं। रिसेप्शन से संपर्क करें या गैर-आपातकालीन समस्या के लिए सहायता अनुरोध भेजें।'},
 gu:{guide:'તમારા રહેઠાણની પ્રકાશિત માહિતીમાં આ સંબંધિત વિગતો મળી છે. નીચેની માહિતી તેની મૂળ ભાષામાં છે.',ai:'તમારા રહેઠાણની પ્રકાશિત માહિતીમાં આ સંબંધિત વિગતો મળી છે.',missing:'રહેઠાણની પ્રકાશિત માહિતીમાં વિશ્વસનીય જવાબ મળ્યો નથી. કૃપા કરીને રિસેપ્શનનો સંપર્ક કરો અથવા સહાય માટે વિનંતી મોકલો.',urgent:'જો કોઈને તાત્કાલિક જોખમ હોય, તો સીધો સ્થાનિક ઇમરજન્સી સેવાઓનો સંપર્ક કરો અને ત્યાંના કર્મચારીઓને જાણ કરો. આ ચેટ અને વિનંતીઓનું ઇમરજન્સી સેવા તરીકે મોનિટરિંગ થતું નથી.',private:'અહીં પાસવર્ડ, ઓળખ દસ્તાવેજો, ચુકવણી કે તબીબી ખાનગી માહિતી શેર કરશો નહીં. ખાનગી સહાય માટે સીધો રહેઠાણના કર્મચારીઓનો સંપર્ક કરો.',human:'રહેઠાણના કર્મચારીઓ તમારી મદદ કરી શકે છે. રિસેપ્શનનો સંપર્ક કરો અથવા બિન-ઇમરજન્સી સમસ્યા માટે સહાયની વિનંતી મોકલો.'}
};
const intents={
 fr:[
  ['grocery groceries supermarket market',['épicerie','épiceries','supermarché','supermarchés','courses','magasin alimentaire','acheter de la nourriture']],
  ['bus transit metro train station',['bus','autobus','métro','tramway','train','transport','transports','gare','arrêt']],
  ['swimming pool',['piscine','natation','nager']],['gym fitness workout',['salle de sport','musculation','gymnase','entraînement','fitness']],
  ['activities sports schedule today',['activités','activité','programme','horaire','aujourd’hui','aujourdhui','aujourd hui','événement','événements','sport']],
  ['wifi internet arrival check-in',['wifi','wi-fi','internet','connexion','arrivée','enregistrement']],
  ['laundry washing',['blanchisserie','laverie','lessive','linge']],['pharmacy health clinic',['pharmacie','clinique','médecin']],
  ['weather forecast',['météo','prévisions','température','pluie','neige']]
 ],
 hi:[
  ['grocery groceries supermarket market',['किराना','किराने','सुपरमार्केट','बाज़ार','बाजार','दुकान','राशन']],
  ['bus transit metro train station',['बस','बसें','मेट्रो','ट्रेन','रेल','परिवहन','स्टेशन','बस स्टॉप']],
  ['swimming pool',['स्विमिंग','तैराकी','पूल']],['gym fitness workout',['जिम','व्यायाम','कसरत','फिटनेस']],
  ['activities sports schedule today',['गतिविधि','गतिविधियाँ','गतिविधियां','खेल','कार्यक्रम','आज','समय सारणी']],
  ['wifi internet arrival check-in',['वाई-फाई','वाईफाई','वाई फाई','इंटरनेट','वाईफ़ाई','कनेक्ट','चेक-इन','चेक इन','आगमन','wifi']],
  ['laundry washing',['कपड़े धोना','लॉन्ड्री','वॉशिंग','धुलाई']],['pharmacy health clinic',['फार्मेसी','दवाई','दवा','क्लिनिक']],
  ['weather forecast',['मौसम','तापमान','बारिश','बर्फ']]
 ],
 gu:[
  ['grocery groceries supermarket market',['કરિયાણું','કરિયાણા','સુપરમાર્કેટ','બજાર','દુકાન']],
  ['bus transit metro train station',['બસ','બસો','મેટ્રો','ટ્રેન','રેલ','વાહનવ્યવહાર','પરિવહન','સ્ટેશન','બસ સ્ટોપ']],
  ['swimming pool',['સ્વિમિંગ','તરવું','પૂલ']],['gym fitness workout',['જિમ','કસરત','ફિટનેસ']],
  ['activities sports schedule today',['પ્રવૃત્તિ','પ્રવૃત્તિઓ','રમત','રમતો','કાર્યક્રમ','આજે','સમયપત્રક']],
  ['wifi internet arrival check-in',['વાઇ-ફાઇ','વાઇફાઇ','વાઈફાઈ','વાઈ-ફાઈ','વાઇ ફાઇ','ઇન્ટરનેટ','જોડાવું','ચેક-ઇન','ચેક ઇન','આગમન','wifi']],
  ['laundry washing',['કપડાં ધોવા','લોન્ડ્રી','ધોવા']],['pharmacy health clinic',['ફાર્મસી','દવા','ક્લિનિક']],
  ['weather forecast',['હવામાન','તાપમાન','વરસાદ','બરફ']]
 ]
};
const signals={
 fr:{
  urgent:['urgence','incendie','ne respire pas','inconscient','inconsciente','danger immédiat','crise cardiaque','agression','suicide','me tuer','hémorragie','alarme incendie','overdose'],
  private:['passeport','carte bancaire','carte de crédit','compte bancaire','numéro assurance sociale','mot de passe est','dossier médical','code pin','mot de passe :'],
  human:['réception','réceptionniste','personnel','représentant','responsable','parler à quelqu’un','parler a quelqu un','plainte','personne réelle'],
  housekeeping:['ménage','nettoyer ma chambre','serviette','serviettes','nettoyage'],
  maintenance:['cassé','cassée','ne fonctionne pas','fuite','réparation','maintenance','clé perdue','enfermé','serrure'],
  tracking:['suivre ma demande','statut de ma demande','état de ma demande','mes demandes']
 },
 hi:{
  urgent:['आपातकाल','आग','सांस नहीं','साँस नहीं','बेहोश','तुरंत खतरा','दिल का दौरा','आत्महत्या','खून बह','हमला'],
  private:['पासपोर्ट','क्रेडिट कार्ड','डेबिट कार्ड','बैंक खाता','पासवर्ड है','पिन नंबर','मेडिकल रिकॉर्ड','पासवर्ड :'],
  human:['रिसेप्शन','कर्मचारी','मैनेजर','प्रबंधक','प्रतिनिधि','किसी से बात','शिकायत'],
  housekeeping:['कमरे की सफाई','सफाई','तौलिया','हाउसकीपिंग'],
  maintenance:['खराब','काम नहीं कर','टूटा','टूटी','लीक','मरम्मत','चाबी खो','मेन्टेनेंस','मेंटेनेंस'],
  tracking:['अनुरोध की स्थिति','मेरे अनुरोध','अनुरोध ट्रैक']
 },
 gu:{
  urgent:['ઇમરજન્સી','કટોકટી','આગ','શ્વાસ નથી','બેભાન','તાત્કાલિક જોખમ','હૃદયરોગનો હુમલો','આત્મહત્યા','લોહી વહી','હુમલો'],
  private:['પાસપોર્ટ','ક્રેડિટ કાર્ડ','ડેબિટ કાર્ડ','બેંક ખાતું','પાસવર્ડ છે','પિન નંબર','તબીબી રેકોર્ડ','પાસવર્ડ :'],
  human:['રિસેપ્શન','કર્મચારી','મેનેજર','પ્રતિનિધિ','કોઈની સાથે વાત','ફરિયાદ'],
  housekeeping:['રૂમ સાફ','સફાઈ','ટુવાલ','હાઉસકીપિંગ'],
  maintenance:['ખરાબ','કામ નથી કર','તૂટ્યું','તૂટી','લીક','સમારકામ','ચાવી ખોવ','મેઇન્ટેનન્સ'],
  tracking:['વિનંતીની સ્થિતિ','મારી વિનંતીઓ','વિનંતી ટ્રેક']
 }
};
function languageSupported(code){return LANGUAGES.some(x=>x.code===code);}
function normalized(value){
 return String(value||'').toLocaleLowerCase().normalize('NFC').replace(/['’ʼ]/g,' ').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
}
function includesTerm(input,terms){
 const value=' '+normalized(input)+' ';
 return terms.some(term=>value.includes(' '+normalized(term)+' '));
}
function curatedQuery(question,language){
 if(language==='en')return question;
 const matches=(intents[language]||[]).filter(([,terms])=>includesTerm(question,terms)).map(([query])=>query);
 return matches.join(' ');
}
function localSignal(question,language){
 if(language==='en')return null;
 const groups=signals[language]||{};
 for(const key of ['urgent','private','tracking','housekeeping','maintenance','human']){
   if(includesTerm(question,groups[key]||[]))return key;
 }
 return null;
}
function localizedMessage(language,key){return messages[language]?.[key]||messages.en[key];}
module.exports={LANGUAGES,languageSupported,curatedQuery,localSignal,localizedMessage};
