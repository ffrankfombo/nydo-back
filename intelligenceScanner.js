const axios = require("axios")
const fs = require("fs")

const sources = [

{
name:"Scholarships",
url:"https://newsapi.org/v2/everything?q=scholarship+students+international&language=en"
},

{
name:"Youth Grants",
url:"https://newsapi.org/v2/everything?q=youth+grant+funding+NGO&language=en"
},

{
name:"Youth Conferences",
url:"https://newsapi.org/v2/everything?q=youth+conference+international&language=en"
},

{
name:"Volunteer Opportunities",
url:"https://newsapi.org/v2/everything?q=international+volunteer+opportunities&language=en"
}

]

async function scanOpportunities(){

let results=[]

for(const source of sources){

try{

const response = await axios.get(source.url)

const articles=response.data.articles || []

articles.slice(0,5).forEach(a=>{

results.push({

id:Date.now()+Math.random(),

category:source.name,

title:a.title,

summary:a.description,

link:a.url,

image:a.urlToImage || "images/opportunity.jpg"

})

})

}catch(err){

console.log("Error scanning",source.name)

}

}

fs.writeFileSync("./opportunitiesFeed.json",JSON.stringify(results,null,2))

console.log("Global opportunity scan completed")

}

scanOpportunities()