"use client";
import { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Header } from "@/components/common/Header";
import RecipeCard from "@/components/features/catalog/RecipeCard";
import { UpsellCard } from "@/components/features/upsell/UpsellCard";
import { InfoprodutoSalesModal } from "@/components/features/infoprodutos/InfoprodutoSalesModal";
import { CategoryCard } from "@/components/features/catalog/CategoryCard";
import { PackCard } from "@/components/features/catalog/PackCard";
import { ErrorToast } from "@/components/common/ErrorToast";
import { DailyGiftSection } from "@/components/features/gamification/DailyGiftSection";
import { PwaPrompt } from "@/components/features/pwa/PwaPrompt";
import { FavoritesModal } from "@/components/FavoritesModal";
import { FooterNavigation } from "@/components/common/FooterNavigation";
import { NotificationsModal } from "@/components/NotificationsModal";
import { UnifiedCheckoutHub } from "@/components/features/checkout/UnifiedCheckoutHub";
import { CartFooter } from "@/components/features/checkout/CartFooter";
import { CategoryDetailView } from "@/components/features/catalog/CategoryDetailView";
import { SearchResultsView } from "@/components/features/catalog/SearchResultsView";
import { RecipeSearchBar } from "@/components/features/catalog/RecipeSearchBar";
import { AllRecipesSection } from "@/components/features/catalog/AllRecipesSection";
import { RecipeGridCard } from "@/components/features/catalog/RecipeGridCard";
import { LightboxModal } from "@/components/features/catalog/LightboxModal";
import { InstallGuideCard } from "@/components/features/pwa/InstallGuideCard";
import { Breadcrumbs } from "@/components/common/Breadcrumbs";
import { AdminSyncButton } from "@/components/features/admin/AdminSyncButton";
import { useAuth } from "@/context/AuthContext";
import { AuthModal } from "@/components/AuthModal";
import { getProfile } from "@/utils/profile";
import { CompleteProfileModal } from "@/components/CompleteProfileModal";
import { MeuAmiguMundoView } from "@/components/features/membros/MeuAmiguMundoView";
import { MeusPedidosView } from "@/components/features/membros/MeusPedidosView";
import { PremiumSalesView } from "@/components/features/membros/PremiumSalesView";
import { captureUTMs, appendShareUTM } from "@/lib/tracking/utmify-service";
import { Share2, ShoppingBag } from "lucide-react";
import { LojaAmiguMundoView } from "@/components/features/membros/LojaAmiguMundoView";
import { supabase } from "@/lib/supabase";
import { getReadNotificationIds } from "@/utils/notificacoesLidas";
import { SOMBRA_3D } from "@/lib/style3d";
import { getPrimeiroAcesso } from "@/utils/primeiroAcesso";
import { 
  getInfoprodutos, 
  getPacks, 
  getNotifications,
  getCategories,
  getRecipesByCategoria,
  getRecipesByIds,
  searchRecipes,
  type SheetRecipe,
  type SheetInfoproduto,
  type SheetPack,
  type SheetNotification,
  type SheetCategoria
} from "@/utils/sheets";
import { type CartItem, calculateCart } from "@/utils/pricing";
import { showCartAdd, showSuccess, showNotificationPopup } from "@/utils/toast";
import { PremiumEmBrevePopup } from "@/components/common/PremiumEmBrevePopup";

const ADMIN_EMAIL = "crochecrochet1@gmail.com";

// Abas da seção de receitas na Home (mesmo padrão de cores dos botões do Premium).
type AbaCatalogo = "todas" | "categorias";
const ABAS_CATALOGO: { id: AbaCatalogo; label: string; cor: string; corAtiva: string }[] = [
  { id: "todas", label: "Todas as receitas", cor: "#5D0599", corAtiva: "#42026b" },
  { id: "categorias", label: "Categorias de receitas", cor: "#3CB19E", corAtiva: "#1F6F63" },
];
const CHAVE_ABA_CATALOGO = "amigumundo-aba-catalogo";

function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function Index() {
  const navigate = useNavigate();
  const location = useLocation();
  const { categoria_slug, id: routeProductId, slug_and_id, termo } = useParams();
  const { user } = useAuth();
  
  const [infoprodutosList, setInfoprodutosList] = useState<SheetInfoproduto[]>([]);
  const [packsList, setPacksList] = useState<SheetPack[]>([]);
  const [notificationsList, setNotificationsList] = useState<SheetNotification[]>([]);
  const [categoriesList, setCategoriesList] = useState<SheetCategoria[]>([]);
  const [shuffledRecipes, setShuffledRecipes] = useState<SheetRecipe[]>([]);
  const [favoriteRecipes, setFavoriteRecipes] = useState<SheetRecipe[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingCategoryRecipes, setIsLoadingCategoryRecipes] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [showRecipe, setShowRecipe] = useState<SheetRecipe | null>(null);
  const [activeUpsell, setActiveUpsell] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFavoritesOpen, setIsFavoritesOpen] = useState(false);
  const [isMeuAmiguMundoOpen, setIsMeuAmiguMundoOpen] = useState(false);
  const [isPremiumSalesOpen, setIsPremiumSalesOpen] = useState(false);
  const [isPremiumEmBreveOpen, setIsPremiumEmBreveOpen] = useState(false);
  const [isLojaOpen, setIsLojaOpen] = useState(false);
  const [isMeusPedidosOpen, setIsMeusPedidosOpen] = useState(false);
  const [catalogTab, setCatalogTab] = useState<AbaCatalogo>(() => {
    try {
      return sessionStorage.getItem(CHAVE_ABA_CATALOGO) === "categorias" ? "categorias" : "todas";
    } catch {
      return "todas";
    }
  });

  const selecionarAbaCatalogo = (aba: AbaCatalogo) => {
    setCatalogTab(aba);
    try {
      sessionStorage.setItem(CHAVE_ABA_CATALOGO, aba);
    } catch {
      // sem sessionStorage (modo privado): só não lembra a escolha
    }
  };
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isMeuAuthModalOpen, setIsMeuAuthModalOpen] = useState(false);
  const [isCompleteProfileOpen, setIsCompleteProfileOpen] = useState(false);
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => getReadNotificationIds());
  const [isDirectEntry, setIsDirectEntry] = useState(false);

  const [favorites, setFavorites] = useState<string[]>(() => {
    const saved = localStorage.getItem("amigumundo-favorites");
    return saved ? JSON.parse(saved) : [];
  });

  const [searchResults, setSearchResults] = useState<SheetRecipe[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    captureUTMs();
  }, []);

  const getTargetId = () => {
    if (slug_and_id) {
      const parts = slug_and_id.split("-");
      return parts[parts.length - 1];
    }
    return routeProductId;
  };

  const targetId = getTargetId();

  useEffect(() => {
    const isPackOrUpsellLink = location.pathname.startsWith("/pack/") || location.pathname.startsWith("/infoproduto/");
    if (isPackOrUpsellLink && targetId && !isLoading) {
      const timer = setTimeout(() => {
        const el = document.getElementById(`item-${targetId}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [location.pathname, targetId, isLoading]);

  useEffect(() => {
    const mesclarFavoritos = async () => {
      if (!user) return;
      const { data } = await supabase
        .from("favoritos")
        .select("codigo_item")
        .eq("usuario_id", user.id);
      if (data && data.length > 0) {
        setFavorites((prev) => {
          const idsSupabase = data.map((f: any) => f.codigo_item);
          const combinados = Array.from(new Set([...prev, ...idsSupabase]));
          return combinados;
        });
      }
    };
    mesclarFavoritos();
  }, [user]);

  useEffect(() => {
    const loadAllData = async () => {
      setIsLoading(true);
      try {
        const [infoprodutosData, packsData, notificationsData, categoriesData] = await Promise.all([
          getInfoprodutos(),
          getPacks(),
          getNotifications(),
          getCategories()
        ]);

        setInfoprodutosList(infoprodutosData.filter(i => i.ativo));
        setPacksList(packsData.filter(p => p.ativo));
        setNotificationsList(notificationsData);

        const activeCategories = categoriesData
          .filter(c => c.ativo)
          .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' }));
        setCategoriesList(activeCategories);

      } catch (e) {
        console.error("Error loading sheets data:", e);
      } finally {
        setIsLoading(false);
      }
    };

    loadAllData();
  }, []);

  useEffect(() => {
    const fetchCategoryRecipes = async () => {
      if (categoria_slug && categoriesList.length > 0) {
        setIsLoadingCategoryRecipes(true);
        const decodedCat = decodeURIComponent(categoria_slug).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        
        const matchedCat = categoriesList.find(c => {
          const titleNormalized = c.titulo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          return titleNormalized === decodedCat;
        });

        if (!matchedCat) {
          setIsLoadingCategoryRecipes(false);
          navigate("/");
          return;
        }

        try {
          const filtered = await getRecipesByCategoria(matchedCat.id);
          setShuffledRecipes(shuffleArray(filtered));
        } catch (e) {
          console.error("Error fetching category recipes:", e);
          setShuffledRecipes([]);
        } finally {
          setIsLoadingCategoryRecipes(false);
        }
      } else {
        setShuffledRecipes([]);
        setIsLoadingCategoryRecipes(false);
      }
    };

    fetchCategoryRecipes();
  }, [categoria_slug, categoriesList, navigate]);

  useEffect(() => {
    const fetchSearchResults = async () => {
      if (termo) {
        setIsSearching(true);
        setSearchResults([]);
        try {
          const results = await searchRecipes(decodeURIComponent(termo));
          setSearchResults(results);
        } catch (e) {
          console.error("Error searching recipes:", e);
          setSearchResults([]);
        } finally {
          setIsSearching(false);
        }
      } else {
        setSearchResults([]);
      }
    };

    fetchSearchResults();
  }, [termo]);

  useEffect(() => {
    const fetchTargetRecipe = async () => {
      if (targetId) {
        try {
          const recipes = await getRecipesByIds([targetId]);
          if (recipes && recipes.length > 0) {
            setShowRecipe(recipes[0]);
          }
        } catch (e) {
          console.error("Error fetching target recipe:", e);
        }
      }
    };

    fetchTargetRecipe();
  }, [targetId]);

  useEffect(() => {
    const fetchFavoriteRecipes = async () => {
      if (isFavoritesOpen && favorites.length > 0) {
        try {
          const recipes = await getRecipesByIds(favorites);
          setFavoriteRecipes(recipes);
        } catch (e) {
          console.error("Error fetching favorite recipes:", e);
        }
      }
    };

    fetchFavoriteRecipes();
  }, [isFavoritesOpen, favorites]);

  useEffect(() => {
    if (notificationsList.length === 0) return;

    const checkNotifications = () => {
      const now = new Date();
      const primeiroAcesso = new Date(getPrimeiroAcesso());
      const pendentes = notificationsList.filter((notif) => {
        if (!notif.ativo) return false;
        const notifTime = new Date(notif.data_hora);
        if (now < notifTime) return false;
        if (notifTime < primeiroAcesso) return false;
        const hasBeenShown = localStorage.getItem(`notif-shown-${notif.id}`);
        return !hasBeenShown;
      });

      pendentes.slice(0, 2).forEach((notif, index) => {
        setTimeout(() => {
          showNotificationPopup(notif.titulo, notif.mensagem, notif.imagem_url, notif.link);
        }, index * 3000);
      });

      pendentes.forEach((notif) => {
        localStorage.setItem(`notif-shown-${notif.id}`, "true");
      });
    };

    checkNotifications();
    const interval = setInterval(checkNotifications, 30000);
    return () => clearInterval(interval);
  }, [notificationsList]);

  useEffect(() => {
    const isDynamicRoute = location.pathname.startsWith("/receita/") || 
                           location.pathname.startsWith("/pack/") || 
                           location.pathname.startsWith("/infoproduto/");
    
    if (isDynamicRoute) {
      setIsDirectEntry(true);
    }
  }, [location.pathname]);

  useEffect(() => {
    const isModalOpen = !!showRecipe || !!activeUpsell || isFavoritesOpen || !!zoomImage || !!categoria_slug || !!targetId || !!termo || isMeuAmiguMundoOpen || isMeusPedidosOpen || isPremiumSalesOpen || isLojaOpen;
    if (isModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [showRecipe, activeUpsell, isFavoritesOpen, zoomImage, categoria_slug, targetId, termo, isMeuAmiguMundoOpen, isMeusPedidosOpen, isPremiumSalesOpen, isLojaOpen]);

  useEffect(() => {
    const savedCart = localStorage.getItem("amigumundo-cart");
    if (savedCart) setCart(JSON.parse(savedCart));
  }, []);

  useEffect(() => {
    localStorage.setItem("amigumundo-cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem("amigumundo-favorites", JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = (id: string, item?: { nome: string; imagem_url: string; tipo: string }) => {
    setFavorites((prev) => {
      const isFav = prev.includes(id);
      if (isFav) {
        showSuccess("Item removido dos favoritos.");
        if (user) {
          supabase.from("favoritos").delete()
            .eq("usuario_id", user.id).eq("codigo_item", id).then(() => {});
        }
        return prev.filter((favId) => favId !== id);
      } else {
        showSuccess("Item adicionado aos favoritos! ❤️");
        if (user && item) {
          supabase.from("favoritos").upsert({
            usuario_id: user.id,
            tipo_item: item.tipo,
            codigo_item: id,
            nome_item: item.nome,
            imagem_url: item.imagem_url,
            favoritado_em: new Date().toISOString(),
          }, { onConflict: "usuario_id,tipo_item,codigo_item" }).then(() => {});
        }
        return [...prev, id];
      }
    });
  };

  const addToCart = (item: CartItem | CartItem[]) => {
    setCart((prev) => {
      const itemsToAdd = Array.isArray(item) ? item : [item];
      const filteredNewItems = itemsToAdd.filter(
        (newItem) => !prev.some((existing) => existing.id === newItem.id)
      );
      if (filteredNewItems.length > 0) {
        const names = filteredNewItems.map(i => i.nome).join(", ");
        showCartAdd(`${names} adicionado(s) ao carrinho!`);
      }
      return [...prev, ...filteredNewItems];
    });
    if (showRecipe) {
      setShowRecipe(null);
      if (targetId) navigate("/");
    }
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  };

  const calculated = calculateCart(cart);

  const handleRecipeAdd = (recipe: SheetRecipe) => {
    addToCart({
      id: recipe.id,
      nome: recipe.nome,
      preco: recipe.preco,
      tipo: "recipe",
      imagem: recipe.imagem_url,
    });
  };

  const handlePackAdd = (packId: string) => {
    const pack = packsList.find((p) => p.id === packId);
    if (pack) addToCart({ 
      id: pack.id, 
      nome: pack.nome, 
      preco: pack.preco, 
      tipo: "pack",
      imagem: pack.imagem_url
    });
  };

  const handleUpsellBuy = () => {
    if (activeUpsell) {
      const upsell = infoprodutosList.find((u) => u.id === activeUpsell);
      if (upsell) {
        const newItem: CartItem = {
          id: upsell.id,
          nome: upsell.nome,
          preco: upsell.preco,
          tipo: "upsell",
          imagem: upsell.imagem_url
        };
        
        setCart((prev) => {
          const updated = prev.find((i) => i.id === newItem.id) ? prev : [...prev, newItem];
          localStorage.setItem("amigumundo-cart", JSON.stringify(updated));
          return updated;
        });

        setActiveUpsell(null);
        navigate("/checkout");
      }
    }
  };

  const isInCart = (id: string) => cart.some((item) => item.id === id);

  const handleOpenMeuAmiguMundo = () => {
    setIsPremiumSalesOpen(true);
  };

  const handlePremiumEmBreve = () => {
    setIsPremiumEmBreveOpen(true);
  };

  const handleEntrarGrupo = async () => {
    const FALLBACK_GRUPO_LINK = "https://chat.whatsapp.com/LGQhKR68mLP3hm0Xv3N1OG?s=cl&p=a&ilr=0";
    try {
      const res = await fetch("/entrar-grupo?formato=json");
      const data = await res.json();
      window.open(data?.link || FALLBACK_GRUPO_LINK, "_blank");
    } catch (e) {
      window.open(FALLBACK_GRUPO_LINK, "_blank");
    }
  };

  const handleSharePromoBanner = async () => {
    const shareUrl = appendShareUTM(`${window.location.origin}/promocoes`);
    try {
      if (navigator.share) {
        await navigator.share({
          title: "AmiguMundo - Promoções",
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        showSuccess("Link copiado com sucesso!");
      }
    } catch (err) {
      console.warn("Erro ao compartilhar banner de promoções:", err);
      try {
        await navigator.clipboard.writeText(shareUrl);
        showSuccess("Link copiado com sucesso!");
      } catch (clipErr) {
        console.error(clipErr);
      }
    }
  };

  const handleOpenMeusPedidos = async () => {
    if (!user) {
      setIsMeusPedidosOpen(true);
      return;
    }
    const profile = await getProfile(user.id);
    if (!profile?.telefone) {
      setIsCompleteProfileOpen(true);
    } else {
      setIsMeusPedidosOpen(true);
    }
  };

  const textureLaranjaStyle = {
    backgroundImage: "url('https://ik.imagekit.io/51b3srlsg/textura_laranja.jpeg?tr=w-300,q-70')",
    backgroundRepeat: "repeat",
    backgroundSize: "150px",
    textShadow: "1px 1px 2px rgba(0,0,0,0.5)"
  };

  const handleOpenNotifications = () => {
    setIsNotificationsOpen(true);
  };

  const handleCloseNotifications = () => {
    setIsNotificationsOpen(false);
    setReadNotificationIds(getReadNotificationIds());
  };

  let metaTitle = "Amigu Mundo";
  let metaImage = "https://ik.imagekit.io/51b3srlsg/icone_amigumundo.png";
  let metaDescription = "Olha o que encontrei no AmiguMundo! Tudo sem ocupar espaço na memória do celular.";

  if (location.pathname.startsWith("/receita/") && targetId) {
    if (showRecipe) {
      metaTitle = `${showRecipe.nome} - R$ ${showRecipe.preco.toFixed(2)}`;
      metaImage = showRecipe.imagem_url;
    }
  } else if (location.pathname.startsWith("/pack/") && targetId) {
    const pack = packsList.find(p => p.id === targetId);
    if (pack) {
      metaTitle = `${pack.nome} - R$ ${pack.preco.toFixed(2)}`;
      metaImage = pack.imagem_url;
    }
  } else if (location.pathname.startsWith("/infoproduto/") && targetId) {
    const upsell = infoprodutosList.find(u => u.id === targetId);
    if (upsell) {
      metaTitle = `${upsell.nome} - R$ ${upsell.preco.toFixed(2)}`;
      metaImage = upsell.imagem_url;
    }
  } else if (termo) {
    metaTitle = `Busca: "${decodeURIComponent(termo)}" - AmiguMundo`;
  } else if (categoria_slug) {
    const decodedCat = decodeURIComponent(categoria_slug).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const matchedCat = categoriesList.find(c => {
      const titleNormalized = c.titulo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return titleNormalized === decodedCat;
    });
    
    if (matchedCat) {
      metaTitle = `Coleção ${matchedCat.titulo} - Amigu Mundo`;
      metaImage = matchedCat.imagem_url;
    }
  }

  return (
    <div className="min-h-screen bg-white pb-24 relative lg:max-w-6xl lg:mx-auto lg:shadow-2xl">
      <Helmet>
        <title>{metaTitle}</title>
        <meta property="og:title" content={metaTitle} />
        <meta property="og:image" content={metaImage} />
        <meta property="og:description" content={metaDescription} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta property="og:image:type" content="image/jpeg" />
      </Helmet>

      <Header cartCount={cart.length} />

      <div className="max-w-6xl mx-auto px-4 my-0 flex flex-col items-center">
        <img 
          src="https://ik.imagekit.io/di3huhaluc/banner_presente_diario.png" 
          alt="Banner Presente Diário" 
          className="w-full max-w-xl h-auto object-contain mix-blend-multiply"
        />
      </div>

      <div className="max-w-6xl mx-auto px-1.5 my-1 flex flex-col items-center relative">
        <div className="relative w-full max-w-xl">
          <img 
            src="https://ik.imagekit.io/di3huhaluc/banner%20topo%20amigumundo.png" 
            alt="Banner do Carrinho AmiguMundo" 
            className="w-full h-auto object-contain rounded-2xl"
          />
          <button
            onClick={handleSharePromoBanner}
            className="absolute top-0 right-0 bg-[#25D366] text-white p-2 rounded-tr-2xl rounded-bl-xl shadow-md hover:scale-105 active:scale-95 transition-transform flex items-center justify-center"
            title="Compartilhar"
          >
            <Share2 size={18} />
          </button>
        </div>
      </div>

      <div className="bg-white mt-0 pt-0 pb-0">
        <section className="py-0">
          <div className="max-w-6xl mx-auto px-4">
            <PwaPrompt />

            <UnifiedCheckoutHub
              cart={cart}
              onRemoveFromCart={removeFromCart}
              onAddToCart={addToCart}
              onCheckout={() => navigate("/checkout")}
              onZoomImage={setZoomImage}
              hasOpenBonusSlot={false}
            />
          </div>
        </section>
      </div>

      <section className="bg-[#F5F5F7] pt-0 pb-0">
        <div className="w-full overflow-hidden">
          <img 
            src="https://ik.imagekit.io/51b3srlsg/Loja_AmiguMundo_amigurumis.jpeg" 
            alt="Loja AmiguMundo" 
            className="w-full h-auto object-cover"
          />
        </div>

        <RecipeSearchBar />

        <div className="max-w-6xl mx-auto px-2 sm:px-4 mt-3">
          <button
            onClick={() => setIsLojaOpen(true)}
            className={`w-full flex items-center justify-center gap-2 py-3 rounded-2xl font-black text-xs sm:text-sm uppercase tracking-wide text-white bg-[#5D0599] active:scale-95 transition-transform hover:-translate-y-0.5 duration-200 ${SOMBRA_3D}`}
          >
            <ShoppingBag size={16} />
            Loja AmiguMundo
          </button>
        </div>

        <div id="secao-categorias" className="max-w-6xl mx-auto px-2 sm:px-4 mt-3">
          <div className="bg-white rounded-3xl p-2 sm:p-3 shadow-lg border border-gray-100/80 flex flex-col gap-2">
            <div className="flex items-stretch gap-2">
              {ABAS_CATALOGO.map((aba) => {
                const ativa = catalogTab === aba.id;
                return (
                  <button
                    key={aba.id}
                    onClick={() => selecionarAbaCatalogo(aba.id)}
                    style={{
                      backgroundColor: aba.cor,
                      borderColor: ativa ? aba.corAtiva : "transparent",
                    }}
                    className={`flex-1 flex items-center justify-center text-center px-1.5 py-2.5 rounded-xl font-black text-[10px] sm:text-xs uppercase tracking-wide leading-tight text-white border-2 transition-all active:scale-95 hover:-translate-y-0.5 duration-200 ${SOMBRA_3D}`}
                  >
                    {aba.label}
                  </button>
                );
              })}
            </div>

            <p className="text-gray-600 text-xs sm:text-sm font-bold text-center uppercase tracking-tight mt-0.5 mb-1">
              NOVAS TRADUÇÕES ADICIONADAS TODOS OS DIAS
            </p>

            <div className={catalogTab === "todas" ? "" : "hidden"}>
              <AllRecipesSection
                renderCard={(recipe) => (
                  <RecipeGridCard
                    recipe={recipe}
                    added={isInCart(recipe.id)}
                    isFavorite={favorites.includes(recipe.id)}
                    onAdd={handleRecipeAdd}
                    onRemove={removeFromCart}
                    onZoomImage={setZoomImage}
                    onToggleFavorite={() =>
                      toggleFavorite(recipe.id, { nome: recipe.nome, imagem_url: recipe.imagem_url, tipo: "receita" })
                    }
                  />
                )}
              />
            </div>

            <div className={catalogTab === "categorias" ? "" : "hidden"}>
              <div className="grid grid-cols-3 lg:grid-cols-6 gap-x-1 gap-y-1.5 lg:gap-4 px-0.5">
                {categoriesList.map((cat) => (
                  <CategoryCard 
                    key={cat.id} 
                    nome={cat.titulo} 
                    imagem={cat.imagem_url}
                    onClick={() => {
                      navigate(`/categoria/${encodeURIComponent(cat.titulo.toLowerCase())}`);
                    }} 
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Seção Infoprodutos em 3D com 2 cards por linha */}
      <section className="py-8 bg-[#2A2A2A] rounded-3xl mx-3 sm:mx-auto max-w-4xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.5),0_15px_30px_-5px_rgba(0,0,0,0.3)] border-2 border-white/10 my-8">
        <div className="px-3 sm:px-6">
          <div 
            style={textureLaranjaStyle}
            className="w-full py-2.5 px-4 mb-3 shadow-md rounded-xl text-center border border-white/15"
          >
            <h2 className="text-base sm:text-xl font-black uppercase tracking-wider text-white m-0 leading-tight">
              COMO TER UM <br /> ATELIÊ LUCRATIVO
            </h2>
          </div>
          
          <div className="mb-6 text-center">
            <p className="text-xs sm:text-sm text-gray-300 font-medium mt-1 max-w-2xl mx-auto leading-relaxed">
              Descubra as soluções exclusivas para atrair clientes pagantes, valorizar o seu trabalho e profissionalizar suas vendas.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-gray-800/80 rounded-2xl aspect-[3/4] animate-pulse" />
              ))
            ) : (
              infoprodutosList.map((upsell) => (
                <div key={upsell.id} id={`item-${upsell.id}`}>
                  <UpsellCard 
                    upsell={{
                      id: upsell.id,
                      nome: upsell.nome,
                      descricao: upsell.descricao,
                      descricaoLonga: upsell.descricao,
                      precoOriginal: upsell.preco * 1.5,
                      precoAtual: upsell.preco,
                      emoji: "💡",
                      cor: "#FF3D9A",
                      beneficios: ["Acesso imediato", "Suporte exclusivo"],
                      copiaVendas: [upsell.descricao],
                      imagem_url: upsell.imagem_url
                    }} 
                    isFavorite={favorites.includes(upsell.id)}
                    onToggleFavorite={() => toggleFavorite(upsell.id, { nome: upsell.nome, imagem_url: upsell.imagem_url, tipo: "infoproduto" })}
                    onOpen={() => {
                      setActiveUpsell(upsell.id);
                    }} 
                    onZoomImage={setZoomImage}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {error && <ErrorToast message={error} onClose={() => setError(null)} />}

      {showRecipe && (
        <div className="modal-overlay" onClick={() => {
          setShowRecipe(null);
          if (targetId) navigate("/");
        }}>
          <div className="modal-content p-6" onClick={(e) => e.stopPropagation()}>
            <Breadcrumbs 
              categoria={categoriesList.find(c => c.id === showRecipe.categoria)?.titulo || showRecipe.categoria} 
              produtoNome={showRecipe.nome} 
            />

            <RecipeCard
              recipe={showRecipe}
              isFavorite={favorites.includes(showRecipe.id)}
              onToggleFavorite={() => toggleFavorite(showRecipe.id, { nome: showRecipe.nome, imagem_url: showRecipe.imagem_url, tipo: "receita" })}
              onAdd={() => handleRecipeAdd(showRecipe)}
              onReject={() => {
                setShowRecipe(null);
                if (targetId) navigate("/");
              }}
              isInCart={isInCart(showRecipe.id)}
            />

            <div className="mt-6 pt-4 border-t border-gray-100 flex flex-col gap-2">
              <button
                onClick={() => {
                  setShowRecipe(null);
                  navigate(`/categoria/${encodeURIComponent(
                    (categoriesList.find(c => c.id === showRecipe.categoria)?.titulo || showRecipe.categoria).toLowerCase()
                  )}`);
                }}
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-800 py-3 rounded-xl font-bold text-xs uppercase tracking-wider transition-all text-center"
              >
                Conhecer mais receitas em {categoriesList.find(c => c.id === showRecipe.categoria)?.titulo || showRecipe.categoria} ➔
              </button>
              <button
                onClick={() => {
                  setShowRecipe(null);
                  navigate("/");
                }}
                className="w-full bg-gray-50 hover:bg-gray-100 text-gray-500 py-2.5 rounded-xl font-bold text-[10px] uppercase tracking-wider transition-all text-center"
              >
                Ver o catálogo completo do AmiguMundo ➔
              </button>
            </div>
          </div>
        </div>
      )}

      {activeUpsell && (
        <InfoprodutoSalesModal
          infoproduto={infoprodutosList.find((u) => u.id === activeUpsell)!}
          onClose={() => setActiveUpsell(null)}
          onBuy={handleUpsellBuy}
        />
      )}

      {/* Seção Super Packs Temáticos */}
      <section className="bg-white py-6">
        <div className="max-w-6xl mx-auto px-4">
          <div 
            style={textureLaranjaStyle}
            className="w-full py-2.5 px-4 mb-4 shadow-sm rounded-xl text-center border border-gray-100"
          >
            <h2 className="text-base sm:text-xl font-black uppercase tracking-wider text-white m-0 leading-tight">
              SUPER PACKS TEMATICOS
            </h2>
          </div>
          <p className="text-gray-600 text-xs sm:text-sm font-bold mb-4 text-center uppercase tracking-tight">
            Suas coleções favoritas reunidas em pacotes completos com descontos imperdíveis.
          </p>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-gray-100 rounded-xl aspect-square animate-pulse" />
              ))
            ) : (
              packsList.map((pack) => (
                <div key={pack.id} id={`item-${pack.id}`}>
                  <PackCard
                    pack={{
                      id: pack.id,
                      nome: pack.nome,
                      descricao: pack.descricao,
                      receitas: 20,
                      precoOriginal: pack.preco * 1.5,
                      precoAtual: pack.preco,
                      emoji: "🎁",
                      imagem_url: pack.imagem_url
                    }}
                    inCart={isInCart(pack.id)}
                    isFavorite={favorites.includes(pack.id)}
                    onToggleFavorite={() => toggleFavorite(pack.id, { nome: pack.nome, imagem_url: pack.imagem_url, tipo: "pack" })}
                    onAdd={() => handlePackAdd(pack.id)}
                    onRemove={() => removeFromCart(pack.id)}
                    onZoomImage={setZoomImage}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <div className="max-w-2xl mx-auto px-4 my-6">
        <button
          onClick={handleEntrarGrupo}
          className="w-full bg-[#0E5E6F] text-white p-3.5 rounded-2xl text-center shadow-md flex items-center justify-center gap-4 hover:scale-[1.01] active:scale-[0.99] transition-transform border border-white/10"
        >
          <div className="h-[44px] w-[44px] rounded-[10px] overflow-hidden shrink-0 flex items-center justify-center bg-transparent">
            <img 
              src="/Gemini_Generated_Image_c43hoxc43hoxc43h (1).png" 
              className="w-full h-full object-cover scale-[1.12] origin-center" 
              alt="WhatsApp" 
            />
          </div>
          <div className="text-left">
            <p className="text-[12px] sm:text-[13px] font-black uppercase tracking-wide leading-tight">
              Ainda não faz parte do nosso grupo?
            </p>
            <p className="text-[10px] sm:text-[11px] font-bold text-white/90 leading-tight mt-0.5">
              Então CLIQUE AQUI e entre no nosso Grupo de Promoções do WhatsApp
            </p>
          </div>
        </button>
      </div>

      <DailyGiftSection />

      <InstallGuideCard />

      <footer className="text-center py-3 px-4 border-t border-gray-100 bg-white">
        <p className="text-[10px] text-gray-300 font-black uppercase tracking-[0.3em]">© 2026 AmiguMundo Artes</p>
      </footer>

      <CartFooter
        count={cart.length}
        total={calculated.total}
        onCheckout={() => navigate("/checkout")}
      />

      {isLojaOpen && <LojaAmiguMundoView onBack={() => setIsLojaOpen(false)} />}

      <FooterNavigation
        onOpenMeuAmiguMundo={handlePremiumEmBreve}
        onOpenNotifications={handleOpenNotifications}
        onOpenMeusPedidos={handleOpenMeusPedidos}
        notificationsCount={notificationsList.filter(n => {
          if (!n.ativo || readNotificationIds.includes(n.id)) return false;
          const dataNotif = new Date(n.data_hora.replace(" ", "T"));
          const agora = new Date();
          const primeiroAcesso = new Date(getPrimeiroAcesso());
          return dataNotif <= agora && dataNotif >= primeiroAcesso;
        }).length}
      />

      <FavoritesModal
        isOpen={isFavoritesOpen}
        onClose={() => setIsFavoritesOpen(false)}
        favoriteIds={favorites}
        onToggleFavorite={(id) => {
          const recipe = favoriteRecipes.find((r) => r.id === id);
          const pack = packsList.find((p) => p.id === id);
          const upsell = infoprodutosList.find((u) => u.id === id);
          const item = recipe 
            ? { nome: recipe.nome, imagem_url: recipe.imagem_url, tipo: "receita" }
            : pack 
            ? { nome: pack.nome, imagem_url: pack.imagem_url, tipo: "pack" }
            : upsell 
            ? { nome: upsell.nome, imagem_url: upsell.imagem_url, tipo: "infoproduto" }
            : undefined;
          toggleFavorite(id, item);
        }}
        onAddToCart={addToCart}
        isInCart={isInCart}
        recipes={favoriteRecipes}
        packs={packsList}
        infoprodutos={infoprodutosList}
      />

      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={handleCloseNotifications}
        notifications={notificationsList}
      />

      {categoria_slug && (
        <CategoryDetailView
          categoriaSlug={categoria_slug}
          recipes={shuffledRecipes}
          isLoading={isLoadingCategoryRecipes}
          isInCart={isInCart}
          onBack={() => navigate("/")}
          onRecipeAdd={handleRecipeAdd}
          onRecipeRemove={removeFromCart}
          onZoomImage={setZoomImage}
          favorites={favorites}
          onToggleFavorite={(id) => {
            const recipe = shuffledRecipes.find((r) => r.id === id);
            toggleFavorite(id, recipe ? { nome: recipe.nome, imagem_url: recipe.imagem_url, tipo: "receita" } : undefined);
          }}
        />
      )}

      {termo && (
        <SearchResultsView
          termo={termo}
          recipes={searchResults}
          isLoading={isSearching}
          isInCart={isInCart}
          onBack={() => {
            navigate("/");
            setTimeout(() => {
              document.getElementById("secao-categorias")?.scrollIntoView({ behavior: "smooth" });
            }, 100);
          }}
          onRecipeAdd={handleRecipeAdd}
          onRecipeRemove={removeFromCart}
          onZoomImage={setZoomImage}
          favorites={favorites}
          onToggleFavorite={(id) => {
            const recipe = searchResults.find((r) => r.id === id);
            toggleFavorite(id, recipe ? { nome: recipe.nome, imagem_url: recipe.imagem_url, tipo: "receita" } : undefined);
          }}
        />
      )}

      {zoomImage && (
        <LightboxModal
          imageUrl={zoomImage}
          onClose={() => setZoomImage(null)}
        />
      )}

      {isMeuAmiguMundoOpen && (
        <MeuAmiguMundoView onBack={() => setIsMeuAmiguMundoOpen(false)} onAddToCart={addToCart} />
      )}

      {isPremiumSalesOpen && (
        <PremiumSalesView onBack={() => setIsPremiumSalesOpen(false)} />
      )}

      <PremiumEmBrevePopup isOpen={isPremiumEmBreveOpen} onClose={() => setIsPremiumEmBreveOpen(false)} />

      {isMeusPedidosOpen && (
        <MeusPedidosView onBack={() => setIsMeusPedidosOpen(false)} />
      )}

      {user?.email === ADMIN_EMAIL && <AdminSyncButton />}

      <AuthModal isOpen={isMeuAuthModalOpen} onClose={() => setIsMeuAuthModalOpen(false)} />

      <CompleteProfileModal
        isOpen={isCompleteProfileOpen}
        onClose={() => setIsCompleteProfileOpen(false)}
        userId={user?.id}
        emailAtual={user?.email}
        onSuccess={() => {
          setIsCompleteProfileOpen(false);
          setIsMeusPedidosOpen(true);
        }}
      />
    </div>
  );
}