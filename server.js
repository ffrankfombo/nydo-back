require("dotenv").config()

const express = require("express")
const cors = require("cors")
const { Pool } = require("pg")
const axios = require("axios")

const app = express()

app.use(cors())
app.use(express.json())

/* ================= DATABASE (RAILWAY READY) ================= */

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
})

pool.connect()
.then(()=>console.log("✅ PostgreSQL Connected"))
.catch(err=>{
  console.error("❌ DB Error:", err.message)
  console.log("⚠ App continues without DB")
})

/* ================= HEALTH ================= */

app.get("/api/health",(req,res)=>{
  res.json({status:"OK"})
})

/* ================= STATUS ================= */

app.get("/", (req,res)=>{
  res.json({
    platform:"NYDO Global Youth Intelligence Platform",
    status:"RUNNING"
  })
})

/* ================= AUTH ================= */

app.post("/api/login",(req,res)=>{
  const {username,password} = req.body

  if(username==="admin" && password==="1234"){
    res.json({status:"success"})
  }else{
    res.status(401).json({error:"Invalid login"})
  }
})

/* ================= YOUTH ================= */

app.post("/api/youth", async (req,res)=>{
try{

const {
name,surname,country,dob,telephone,email,education,field,comments
} = req.body

if(!name || !country){
return res.status(400).json({error:"Missing required fields"})
}

const result = await pool.query(
`INSERT INTO youth
(name,surname,country,dob,telephone,email,education,field,comments)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
RETURNING *`,
[name,surname,country,dob,telephone,email,education,field,comments]
)

res.json(result.rows[0])

}catch(err){
console.log("Youth insert error:", err.message)
res.status(500).json({error:"DB error"})
}
})

app.get("/api/youth", async (req,res)=>{
try{
const result = await pool.query("SELECT * FROM youth ORDER BY id DESC")
res.json(result.rows)
}catch(err){
console.log("Youth fetch error:", err.message)
res.json([])
}
})

/* ================= FUNDING ================= */

app.post("/api/funding", async (req,res)=>{
try{

const {donor,country,amount,project} = req.body

const result = await pool.query(
`INSERT INTO funding (donor,country,amount,project)
VALUES ($1,$2,$3,$4)
RETURNING *`,
[donor,country,amount,project]
)

res.json(result.rows[0])

}catch(err){
console.log("Funding insert error:", err.message)
res.status(500).json({error:"DB error"})
}
})

app.get("/api/funding", async (req,res)=>{
try{
const result = await pool.query("SELECT * FROM funding")
res.json(result.rows)
}catch(err){
console.log("Funding fetch error:", err.message)
res.json([])
}
})

/* ================= FUNDING ANALYTICS ================= */

app.get("/api/funding/analytics", async (req,res)=>{
try{

const total = await pool.query("SELECT SUM(amount) FROM funding")
const donors = await pool.query("SELECT COUNT(DISTINCT donor) FROM funding")
const projects = await pool.query("SELECT COUNT(DISTINCT project) FROM funding")

res.json({
totalFunding: total.rows[0].sum || 0,
totalDonors: donors.rows[0].count || 0,
totalProjects: projects.rows[0].count || 0
})

}catch(err){
console.log("Funding analytics error:", err.message)
res.json({totalFunding:0,totalDonors:0,totalProjects:0})
}
})

/* ================= GLOBAL MAP ================= */

app.get("/api/map", async (req,res)=>{
try{
const result = await pool.query(`
SELECT country, COUNT(*) as total
FROM youth
GROUP BY country
`)
res.json(result.rows)
}catch(err){
console.log("Map error:", err.message)
res.json([])
}
})

/* ================= REGIONS ================= */

function getRegion(country){

const map = {
"Africa":["Cameroon","Nigeria","Kenya","Ghana","South Africa"],
"Europe":["United Kingdom","France","Germany","Italy"],
"America":["USA","Canada","Brazil"],
"Asia":["India","China","Japan"]
}

for(let region in map){
if(map[region].includes(country)) return region
}

return "Global"
}

app.get("/api/regions", async (req,res)=>{
try{

const result = await pool.query("SELECT country FROM youth")

let regions={}

result.rows.forEach(r=>{
const region = getRegion(r.country)
regions[region]=(regions[region]||0)+1
})

res.json(regions)

}catch(err){
console.log("Regions error:", err.message)
res.json({})
}
})

/* ================= 🤖 AI RECOMMEND ================= */

app.get("/api/recommend/:id", async (req,res)=>{
try{

const userRes = await pool.query("SELECT * FROM youth WHERE id=$1",[req.params.id])
const user = userRes.rows[0]

if(!user) return res.json([])

let opportunities=[]

try{
const response = await axios.get(
"https://opportunitiesforyouth.org/wp-json/wp/v2/posts",
{timeout:5000}
)

response.data.slice(0,20).forEach(p=>{
opportunities.push({
title:p.title.rendered,
summary:p.excerpt.rendered.replace(/<[^>]+>/g,''),
link:p.link
})
})

}catch(err){
console.log("⚠ Live data skipped")
}

opportunities.push(
{title:"UN Youth Leadership Conference",summary:"Leadership program",link:"#"},
{title:"World Bank Internship",summary:"Development internship",link:"#"},
{title:"Google Scholarship",summary:"Tech funding",link:"#"}
)

const fieldWords = (user.field || "").toLowerCase().split(" ")
const country = (user.country || "").toLowerCase()

let results = opportunities.map(o=>{

let score = 0
const text = (o.title + " " + o.summary).toLowerCase()

fieldWords.forEach(w=>{
if(w.length > 3 && text.includes(w)){
score += 25
}
})

if(text.includes(country)) score += 20

if(text.includes("scholarship")) score += 20
if(text.includes("grant")) score += 20
if(text.includes("fellowship")) score += 20
if(text.includes("internship")) score += 15

score += 10

return {...o,score}

})
.filter(r=>r.score >= 40)
.sort((a,b)=>b.score-a.score)

res.json(results.slice(0,10))

}catch(err){
console.log("AI error:", err.message)
res.json([])
}
})

/* ================= START ================= */

const PORT = process.env.PORT || 5000

app.listen(PORT, ()=>{
console.log(`🚀 NYDO GLOBAL SERVER RUNNING ON PORT ${PORT}`)
})