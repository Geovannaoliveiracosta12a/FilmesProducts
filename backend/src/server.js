import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import fs from 'fs/promises'
import path from 'path'

const app = express()

app.use(cors())
app.use(express.json())

const filePath = path.resolve(process.cwd(), process.env.DATA_FILE || 'data/movies.json')

await fs.access(filePath).catch(async () => {
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, '[]', 'utf8')
})

const parseJson = content => {
  const clean = content.replace(/^\uFEFF/, '')
  return JSON.parse(clean)
}

const readMovies = async () => {
  const content = await fs.readFile(filePath, 'utf8').catch(() => null)
  if (!content) {
    return null
  }
  return parseJson(content)
}

const writeMovies = movies => fs.writeFile(filePath, JSON.stringify(movies, null, 2), 'utf8')

const normalizeMovie = payload => {
  const movie = {
    nome: String(payload?.nome || '').trim(),
    ano: Number(payload?.ano),
    categoria: String(payload?.categoria || '').trim(),
    descricao: String(payload?.descricao || '').trim(),
    preco: Number(payload?.preco)
  }

  const isValid =
    movie.nome &&
    Number.isInteger(movie.ano) &&
    movie.categoria &&
    movie.descricao &&
    Number.isFinite(movie.preco)

  return isValid ? movie : null
}

app.get('/', (req, res) => {
  return res.status(200).json({ message: 'api de filmes online' })
})

app.get('/movies', async (req, res) => {
  const movies = await readMovies()
  if (!movies) {
    return res.status(500).json({ message: 'erro ao carregar filmes' })
  }
  return res.status(200).json({ message: 'lista de filmes', movies })
})

app.post('/movies', async (req, res) => {
  const movie = normalizeMovie(req.body)
  if (!movie) {
    return res.status(400).json({ message: 'filme invalido' })
  }

  const movies = await readMovies()
  if (!movies) {
    return res.status(500).json({ message: 'erro ao cadastrar filme' })
  }

  const nextId = movies.reduce((maxId, item) => {
    const currentId = Number(item?.id)
    return Number.isInteger(currentId) ? Math.max(maxId, currentId) : maxId
  }, 0) + 1

  const created = {
    id: nextId,
    ...movie
  }

  movies.push(created)
  await writeMovies(movies)

  return res.status(201).json({ message: 'filme cadastrado com sucesso', movie: created })
})

app.delete('/movies/:id', async (req, res) => {
  const movies = await readMovies()
  if (!movies) {
    return res.status(500).json({ message: 'erro ao excluir filme' })
  }

  const movieId = String(req.params.id)
  const index = movies.findIndex(movie => String(movie?.id) === movieId)

  if (index === -1) {
    return res.status(404).json({ message: 'filme nao encontrado' })
  }

  const [removedMovie] = movies.splice(index, 1)
  await writeMovies(movies)

  return res.status(200).json({ message: 'filme excluido com sucesso', movie: removedMovie })
})

const port = Number(process.env.PORT || 3000)

app.listen(port, () => {
  console.log(`api running on port ${port}`)
})
