import express from 'express'
const app=express()
app.get('/health',(_,res)=>res.json({ok:true}))
if(process.argv.includes('--dev'))app.use((await (await import('vite')).createServer({server:{middlewareMode:true}})).middlewares)
else app.use(express.static('dist'))
app.listen(Number(process.env.PORT||3000))
