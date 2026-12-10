export const exportToCSV = (filename, headers, rows) => {
    const escapeCell = (cell) => {
        const value = cell === null || cell === undefined ? '' : String(cell)
        return `"${value.replace(/"/g, '""')}"`
    }

    const csvLines = [
        headers.map(escapeCell).join(','),
        ...rows.map((row) => row.map(escapeCell).join(',')),
    ]

    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
        type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
}
