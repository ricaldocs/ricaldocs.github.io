# frozen_string_literal: true

# Memberi deskripsi unik pada halaman kategori dan tag agar tidak memakai deskripsi situs yang sama.
module Ricaldocs
  class ArchiveDescription < Jekyll::Generator
    # Harus berjalan setelah jekyll-archives membuat halamannya.
    priority :lowest

    def generate(site)
      (site.config["archives"] || []).each do |page|
        next unless %w[category tag].include?(page.type.to_s)

        label = page.type.to_s == "category" ? "kategori" : "tag"
        page.data["description"] ||=
          "Kumpulan #{page.posts.size} artikel teknis dengan #{label} #{page.title} di #{site.config['title']}."
      end
    end
  end
end
