const fs = require("fs")
const fetch = require("node-fetch")

const NEWS_API = "https://newsapi.org/v2/everything?q=youth+development+conference+education+opportunity&language=en&apiKey=YOUR_KEY"

async function collectNews(){

const response = await fetch(NEWS_API)

const data = await response.json()

const articles = data.articles.slice(0,10).map(a=>({

title:a.title,
summary:a.description,
image:a.urlToImage || "images/news.jpg",
link:a.url

}))

fs.writeFileSync("./news.json", JSON.stringify(articles,null,2))

console.log("Weekly youth news updated")

}

collectNews()