import {useState} from 'react';
import {ScrollView,View,Text,TextInput,Pressable,StyleSheet} from 'react-native';
import {reviewDraft,type DraftInput} from '../review.mjs';
const initial:DraftInput={title:'',text:'',repo:'',sha:'',observedAt:''};
const fields=[['title','Title',150],['text','Public-source draft',20000],['repo','Repository name (no owner prefix)',100],['sha','Full commit SHA',40],['observedAt','Observation time (UTC ISO 8601)',24]] as const;
export default function Home(){
 const [draft,setDraft]=useState(initial),[result,setResult]=useState<ReturnType<typeof reviewDraft>|null>(null);
 return <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
 <Text style={s.title}>Field Note draft</Text><Text style={s.copy}>Prepare a draft on your device. Format validation does not verify the source, authorize publication or sync with a provider. Use only public, non-sensitive material.</Text>
 {fields.map(([key,label,max])=><View key={key}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} multiline={key==='text'} autoCapitalize={key==='title'||key==='text'?'sentences':'none'} autoCorrect={key==='title'||key==='text'} maxLength={max} value={draft[key]} onChangeText={v=>{setDraft(p=>({...p,[key]:v}));setResult(null);}} style={[s.input,key==='text'&&s.body]}/></View>)}
 <Pressable accessibilityRole="button" style={s.primary} onPress={()=>setResult(reviewDraft(draft))}><Text style={s.primaryText}>Review draft format</Text></Pressable>
 {result&&<View style={s.panel} accessibilityLiveRegion="polite">{result.status==='DRAFT_FORMAT_VALID'?<><Text style={s.label}>{result.title}</Text><Text style={s.copy}>{result.text}</Text><Text style={s.copy}>Reported source: {result.source.repo} · {result.source.sha}</Text><Text style={s.copy}>Format valid. Source unverified. Founder review required.</Text></>:<Text style={s.copy}>Draft format invalid. Check required fields and observation freshness (within 24 hours).</Text>}</View>}
 <Pressable accessibilityRole="button" style={s.button} onPress={()=>{setDraft(initial);setResult(null);}}><Text style={s.label}>Clear draft</Text></Pressable>
 </ScrollView>;
}
const s=StyleSheet.create({page:{padding:20,gap:16,backgroundColor:'#faf4e7',flexGrow:1},title:{fontSize:27,fontWeight:'700',color:'#28231c'},copy:{fontSize:16,lineHeight:23,color:'#564b3d'},label:{fontSize:15,fontWeight:'600',color:'#28231c'},input:{minHeight:46,borderWidth:1,borderColor:'#a99b84',borderRadius:8,color:'#28231c',padding:10,marginTop:6},body:{minHeight:160,textAlignVertical:'top'},panel:{padding:16,backgroundColor:'#eee4d2',borderRadius:12,gap:8},primary:{padding:14,backgroundColor:'#614a29',borderRadius:9},primaryText:{color:'#fff',fontWeight:'700',textAlign:'center'},button:{padding:14,borderWidth:1,borderColor:'#a99b84',borderRadius:9}});
