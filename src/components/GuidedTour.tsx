import React, { useState, useEffect } from "react";
import { Joyride, CallBackProps, STATUS, Step } from "react-joyride";

export function GuidedTour() {
  const [run, setRun] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("currentUser");
      if (savedUser) {
        const user = JSON.parse(savedUser);
        setUserId(user.id || user.username);
        const hasSeenTour = localStorage.getItem(`has_seen_tour_${user.id || user.username}`);
        if (!hasSeenTour) {
          setRun(true);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const handleJoyrideCallback = (data: CallBackProps) => {
    const { status } = data;
    const finishedStatuses: string[] = [STATUS.FINISHED, STATUS.SKIPPED];

    if (finishedStatuses.includes(status)) {
      setRun(false);
      if (userId) {
        localStorage.setItem(`has_seen_tour_${userId}`, "true");
      }
    }
  };

  const steps: Step[] = [
    {
      target: "body",
      content: "Bem-vindo à Ferragista Juca IA! Vamos fazer um rápido tour para conhecer as principais funcionalidades.",
      placement: "center",
      disableBeacon: true,
    },
    {
      target: ".tour-sidebar",
      content: "Aqui no menu lateral você pode navegar entre todos os módulos do sistema. Dependendo do seu nível de acesso, algumas áreas podem estar bloqueadas.",
      placement: "right",
    },
    {
      target: ".tour-dashboard",
      content: "No painel de Visão Geral (Dashboard), você acompanha o resumo das vendas, produtos em alerta de estoque e fechamento do dia.",
      placement: "right",
    },
    {
      target: ".tour-pos",
      content: "O Ponto de Venda (PDV) é onde você realiza as vendas. É rápido, fácil e suporta leitura de código de barras.",
      placement: "right",
    },
    {
      target: ".tour-estoque",
      content: "No controle de Estoque, você gerencia seus produtos, acompanha a quantidade mínima e margens de lucro.",
      placement: "right",
    },
    {
      target: ".tour-finance",
      content: "Em Financeiro, controle as entradas, saídas, boletos e o saldo em caixa (incluindo fiado e adiantamentos).",
      placement: "right",
    },
    {
      target: ".tour-chatbot",
      content: "Precisa de ajuda? O Chatbot Juca IA entende comandos de voz e te ajuda a mexer no sistema e tirar dúvidas rapidamente!",
      placement: "left",
    }
  ];

  return (
    <Joyride
      callback={handleJoyrideCallback}
      continuous
      hideCloseButton
      run={run}
      scrollToFirstStep
      showProgress
      showSkipButton
      steps={steps}
      styles={{
        options: {
          zIndex: 10000,
          primaryColor: "#5a45ff",
          textColor: "#1f2937",
          backgroundColor: "#ffffff",
        },
        buttonClose: {
          display: "none",
        },
      }}
      locale={{
        back: "Voltar",
        close: "Fechar",
        last: "Concluir",
        next: "Próximo",
        skip: "Pular",
      }}
    />
  );
}
