const messages={login_required:'Эхлээд нэвтэрнэ үү.',invalid_credentials:'Имэйл эсвэл нууц үг буруу байна.',registration_unavailable:'Бүртгүүлэх боломжгүй. Өмнө бүртгүүлсэн бол нэвтрэх эсвэл нууц үгээ сэргээнэ үү.',invalid_fields:'Мэдээллээ шалгана уу.',password_length:'Нууц үг 12–128 тэмдэгт байна.',rate_limited:'Хэт олон оролдлого. 15 минутын дараа дахин оролдоно уу.',email_unavailable:'Имэйл илгээх үйлчилгээ одоогоор тохируулагдаагүй эсвэл боломжгүй байна.',email_verification_required:'Эхлээд имэйлээ баталгаажуулна уу.',invalid_token:'Холбоос хүчингүй эсвэл хугацаа дууссан байна.',forbidden:'Энэ үйлдлийг хийх эрхгүй байна.',application_exists:'Таны хүсэлт өмнө нь бүртгэгдсэн байна.',invalid_transition:'Төлөв өөрчлөгдсөн байна. Дахин ачаална уу.',stock_unavailable:'Үлдэгдэл хүрэлцэхгүй эсвэл үнэ өөрчлөгдсөн байна. Дахин ачаална уу.',idempotency_conflict:'Энэ хүсэлтийн дугаар өөр захиалгад ашиглагдсан байна.',sample_not_orderable:'Жишиг зарыг бодитоор захиалах боломжгүй.'};
export async function apiRequest(path,{method='GET',data,signal,headers={}}={}){
 let response;try{response=await fetch(path,{method,credentials:'same-origin',signal,headers:{...(data===undefined?{}:{'Content-Type':'application/json'}),...headers},...(data===undefined?{}:{body:JSON.stringify(data)})})}catch(error){if(error.name==='AbortError')throw error;throw new Error('Сүлжээний холболтоо шалгаад дахин оролдоно уу.')}
 let result;try{result=await response.json()}catch{throw new Error('Серверийн хариу буруу байна. Дахин оролдоно уу.')}
 if(!response.ok){const error=new Error(messages[result.error]||'Үйлчилгээ түр боломжгүй байна. Дахин оролдоно уу.');error.code=result.error;error.status=response.status;throw error}return result;
}
/** Follow bounded server pages; never silently omit older private records. */
export async function apiCollection(path,key,{signal}={}){
 const rows=[],seen=new Set();let cursor=0;
 do{const result=await apiRequest(path+'?cursor='+cursor,{signal});if(!Array.isArray(result[key]))throw new Error('Серверийн хариу буруу байна.');for(const row of result[key])if(!seen.has(row.id)){seen.add(row.id);rows.push(row)}
  const next=result.nextCursor;if(next!==null&&(!Number.isSafeInteger(next)||next<=cursor))throw new Error('Серверийн хариу буруу байна.');cursor=next;
 }while(cursor!==null);return {[key]:rows};
}
