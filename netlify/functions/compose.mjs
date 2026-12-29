import { getStore } from '@netlify/blobs';
import { handle } from '../../server/studio.mjs';

export const config={
 path:'/api/compose',
 rateLimit:{windowLimit:10,windowSize:60,aggregateBy:['ip','domain']}
};

export default async function compose(request){
 return handle(request,()=>getStore({name:'studio-budget',consistency:'strong'}));
}
