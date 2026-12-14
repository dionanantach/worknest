export const avatarPresets = [
 ['01-curly','Rambut ikal'],['02-long-hair','Rambut panjang'],['03-headphones','Headphone'],['04-cap','Topi'],['05-curly-short','Ikal pendek'],['06-glasses','Kacamata'],['07-baseball-cap','Topi bisbol'],['08-hijab','Hijab'],['09-cat','Kucing'],['10-shiba','Shiba'],['11-astronaut','Astronaut'],['12-robot','Robot'],
].map(([id,label])=>({id,label,src:`/worknest/avatars/${id}.png`}));
