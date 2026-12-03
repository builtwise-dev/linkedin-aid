import { ref, computed, onMounted, watch } from 'vue';
import { browser } from 'wxt/browser';
import { useDataStore } from '@/store/data-store';
import { getEffectivePositions } from '@/helpers/lead-helper';
import { companyService } from '@/services/company-service';
import { storageService } from '@/services/storage-service';
import { sanitizeText } from '@/helpers/text-helper';
import { titleTargets, titleStates, generateLeadTitle, TitleTarget, TitleState } from '@/helpers/title-helper';
import { parseLinkedInUrn } from '@/helpers/urn';
import { getRelativeTime } from '@/helpers/date-helper';
import { getSalesNavigatorLeadUrl, getSalesNavigatorCompanyUrl } from '@/helpers/url-helpers';
import type { OptionalDeepReadonly } from '@/types/common';
import type { Lead } from '@/types/linkedin/lead/lead';
import type { Company } from '@/types/linkedin/company/company';
import { DEFAULT_COPY_LEAD_ACTIONS, DEFAULT_COPY_LEAD_MODAL_VISIBILITY, type CopyLeadSettings } from '@/types/storage/copy-lead-settings';

export function useCopyLead(lead: OptionalDeepReadonly<Lead>) {
  const modalVisibility = ref({ ...DEFAULT_COPY_LEAD_MODAL_VISIBILITY });
  const viewMode = ref('text');
  const viewOptions = [
    { label: 'Text', value: 'text' },
    { label: 'JSON', value: 'json' },
  ];

  // Lead Fields
  const leadFields = ref({
    fullName: true,
    headline: true,
    location: true,
    summary: true,
    recentActivity: true,
    mutualConnections: true,
    position: {
      title: true,
      companyName: true,
      industry: true,
      location: true,
      startedOn: true,
      description: true,
    },
  });

  // Positions
  const selectedPositionIds = ref<number[]>([]);
  const primaryPositionId = ref<number | null>(null);

  const currentPositions = computed(() => {
    return effectivePositions.value.filter(p => p.current) || [];
  });

  const selectedPositionUrns = computed(() => {
    return selectedPositionIds.value
      .map(id => effectivePositions.value.find(p => p.posId === id)?.companyUrn)
      .filter((urn): urn is string => !!urn);
  });

  // Insights & Skills
  const selectedInsights = ref<string[]>([]);
  const selectedSkills = ref<string[]>([]);

  const insightFilters = ref<string[]>([]);

  const insightSelectionOptions = [
    { label: 'Posts', value: 'posts' },
    { label: 'Reshared posts', value: 'posts_reshared' },
    { label: 'Comments', value: 'comments' },
  ];

  watch(insightFilters, (newFilters) => {
    if (!lead.insights?.elements) return;

    const targetIds = new Set<string>();

    newFilters.forEach(filter => {
      if (filter === 'posts') {
        lead.insights!.elements
          .filter(e => e.activityUnion?.postActivity && !e.activityUnion.postActivity.rootActivity)
          .forEach(e => targetIds.add(e.insightId));
      }
      if (filter === 'posts_reshared') {
        lead.insights!.elements
          .filter(e => e.activityUnion?.postActivity?.rootActivity)
          .forEach(e => targetIds.add(e.insightId));
      }
      if (filter === 'comments') {
        lead.insights!.elements
          .filter(e => e.activityUnion?.commentActivity)
          .forEach(e => targetIds.add(e.insightId));
      }
    });

    selectedInsights.value = Array.from(targetIds);
  }, { deep: true });

  // Company Fields
  const companyFields = ref({
    name: true,
    description: true,
    industry: true,
    location: true,
    revenueRange: true,
    specialties: true,
    type: true,
    yearFounded: true,
    employeeCount: true,
  });

  const selectedCompanies = ref<Record<string, Company>>({});
  const isLoadingCompany = ref(false);
  const capturedCompanyUrns = ref<string[]>([]);
  const LEAD_TITLES_KEY = 'lead_titles';

  const isCopied = ref(false);
  const isTitleCopied = ref(false);
  const copyTimeout = ref<ReturnType<typeof setTimeout> | null>(null);

  const selectedCompanyUrls = computed(() => {
    return effectivePositions.value
      .filter(p => selectedPositionIds.value.includes(p.posId))
      .map(p => {
        const isLoadedInStore = p.companyUrn ? !!selectedCompanies.value[p.companyUrn] : false;
        const isCaptured = p.companyUrn ? capturedCompanyUrns.value.includes(p.companyUrn) : false;
        const isLoaded = isLoadedInStore || isCaptured;

        return {
          name: p.companyName,
          urn: p.companyUrn,
          url: p.companyUrn ? getSalesNavigatorCompanyUrl(p.companyUrn) : null,
          isLoaded
        };
      });
  });

  const missingCompanies = computed(() => {
    return selectedCompanyUrls.value.filter(c => !c.isLoaded);
  });

  const visibleSteps = computed(() => {
    const steps = [1];

    // Step 2: Company Info
    if (modalVisibility.value.companiesFields || missingCompanies.value.length > 0) {
      steps.push(2);
    }

    // Step 3: Insights & Skills
    const hasInsights = (lead.insights?.elements?.length ?? 0) > 0;
    const hasSkills = (lead.extra?.skills?.length ?? 0) > 0;
    if (hasInsights || (modalVisibility.value.skills && hasSkills)) {
      steps.push(3);
    }

    // Step 4: Title Settings
    if (modalVisibility.value.titleSettings) {
      steps.push(4);
    }

    steps.push(5);
    return steps;
  });

  const currentStepIndex = ref(0);
  const currentStep = computed(() => visibleSteps.value[currentStepIndex.value] || 1);
  const totalSteps = computed(() => visibleSteps.value.length);

  const { copyLeadSettings, leadTitles, leadPositionRelationsMap, companiesMap } = useDataStore();

  const effectivePositions = computed(() => {
    if (lead.main?.positions) {
      return getEffectivePositions(lead.entityUrn, lead.main.positions as any[], leadPositionRelationsMap.value, companiesMap.value);
    }
    return lead.searchResult?.currentPositions || [];
  });

  const titleCopyTimeout = ref<ReturnType<typeof setTimeout> | null>(null);
  const leadTitle = ref<string | null>(null);

  const targets = computed(() => copyLeadSettings.value?.titleTargets || titleTargets);
  const states = computed(() => copyLeadSettings.value?.titleStates || titleStates);
  const copyActions = computed(() => ({
    ...DEFAULT_COPY_LEAD_ACTIONS,
    ...copyLeadSettings.value?.actions,
  }));

  const selectedTarget = ref(targets.value[0]?.value || '');
  const selectedState = ref(states.value[0]?.value || '');
  const prefix = ref('');
  const wrapText = ref(false);

  const loadCapturedCompanyUrns = async () => {
    const companies = await companyService.findCompanies();
    capturedCompanyUrns.value = Object.keys(companies);
  };

  const loadLeadTitle = async () => {
    if (!lead.entityUrn) return;
    const titles = leadTitles.value;
    if (titles[lead.entityUrn]) {
      leadTitle.value = titles[lead.entityUrn];
    }
  };

  onMounted(async () => {
    await loadCapturedCompanyUrns();
    await loadLeadTitle();

    // Load default settings if any from store
    if (copyLeadSettings.value) {
      const s = copyLeadSettings.value;
      if (s.leadFields) leadFields.value = { ...leadFields.value, ...s.leadFields };
      if (s.companyFields) companyFields.value = { ...companyFields.value, ...s.companyFields };
      if (s.modalVisibility) modalVisibility.value = { ...modalVisibility.value, ...s.modalVisibility };
      if (s.selectedTarget) selectedTarget.value = s.selectedTarget;
      if (s.selectedState) selectedState.value = s.selectedState;
      if (s.prefix) prefix.value = s.prefix;
      if (s.viewMode) viewMode.value = s.viewMode;
      if (s.wrapText !== undefined) wrapText.value = s.wrapText;
      if (s.insightFilters) insightFilters.value = [...s.insightFilters];
    }

    // Set default position
    if (lead.main?.defaultPosition) {
      const defPos = lead.main.defaultPosition;
      const found = effectivePositions.value.find(p => p.posId === defPos.posId);
      if (found) {
        selectedPositionIds.value = [found.posId];
      }
    } else if (currentPositions.value.length > 0) {
      selectedPositionIds.value = [currentPositions.value[0].posId];
    }
  });

  watch(selectedPositionUrns, async (newUrns) => {
    if (newUrns.length > 0) {
      isLoadingCompany.value = true;
      try {
        const results: Record<string, Company> = {};
        for (const urn of newUrns) {
          const id = parseLinkedInUrn(urn).id;
          const company = await companyService.findCompanyById(id);
          if (company) {
            results[urn] = company;
          }
        }
        selectedCompanies.value = results;
      } catch (e) {
        console.error('Failed to fetch companies', e);
      } finally {
        isLoadingCompany.value = false;
      }
    } else {
      selectedCompanies.value = {};
    }
  }, { immediate: true, deep: true });

  const nextStep = () => {
    if (currentStepIndex.value < visibleSteps.value.length - 1) {
      currentStepIndex.value++;
    }
  };

  const prevStep = () => {
    if (currentStepIndex.value > 0) {
      currentStepIndex.value--;
    }
  };

  const generateCopyText = () => {
    let sections: string[] = [];
    const main = lead.main;

    if (main) {
      let leadInfo = '### LEAD INFO\n';
      if (leadFields.value.fullName) leadInfo += `Name: ${main.fullName}\n`;
      if (leadFields.value.headline) leadInfo += `Headline: ${main.headline}\n`;
      if (leadFields.value.location) leadInfo += `Location: ${main.location}\n`;
      if (leadFields.value.summary && main.summary) {
        leadInfo += `Summary:\n${sanitizeText(main.summary, true)}\n`;
      }
      if (leadFields.value.mutualConnections && lead.searchResult) {
        const mutualBadge = lead.searchResult.spotlightBadges?.find(b => b.id === 'SECOND_DEGREE_CONNECTION');
        if (mutualBadge) {
          leadInfo += `Mutual Connections: ${mutualBadge.displayValue}\n`;
        }
      }
      if (leadFields.value.recentActivity && lead.searchResult) {
        const activityBadge = lead.searchResult.spotlightBadges?.find(b => b.id === 'POSTED_ON_LINKEDIN');
        if (activityBadge) {
          leadInfo += `Recent Activity: ${activityBadge.displayValue}\n`;
        }
      }
      sections.push(leadInfo.trim());
    }

    if (selectedPositionIds.value.length > 0) {
      selectedPositionIds.value.forEach((posId, index) => {
        const pos = effectivePositions.value.find(p => p.posId === posId);
        if (pos) {
          const isPrimary = posId === primaryPositionId.value;
          const num = selectedPositionIds.value.length > 1 ? `${index + 1}. ` : '';
          let posInfo = isPrimary ? `### ${num}CURRENT POSITION (PRIMARY)\n` : `### ${num}CURRENT POSITION\n`;
          if (leadFields.value.position.title) posInfo += `Title: ${pos.title}\n`;
          if (leadFields.value.position.companyName) posInfo += `Company: ${pos.companyName}\n`;
          if (leadFields.value.position.industry) {
            const company = pos.companyUrn ? selectedCompanies.value[pos.companyUrn] : null;
            const industry = pos.companyUrnResolutionResult?.industry || company?.main?.industry;
            if (industry) {
              posInfo += `Industry: ${industry}\n`;
            }
          }
          if (leadFields.value.position.location && pos.location) posInfo += `Location: ${pos.location}\n`;
          if (leadFields.value.position.startedOn && pos.startedOn) {
            const date = new Date(pos.startedOn.year, (pos.startedOn.month || 1) - 1);
            posInfo += `Started: ${getRelativeTime(date.getTime())}\n`;
          }
          if (leadFields.value.position.description && pos.description) {
            posInfo += `Description:\n${sanitizeText(pos.description, true)}\n`;
          }

          if (posInfo.trim() !== `### ${num}CURRENT POSITION` && posInfo.trim() !== `### ${num}CURRENT POSITION (PRIMARY)`) {
            sections.push(posInfo.trim());
          }
        }
      });
    }

    if (selectedSkills.value.length > 0) {
      sections.push(`### SKILLS\n${selectedSkills.value.join(', ')}`);
    }

    if (selectedInsights.value.length > 0) {
      let insightsText = '### RECENT ACTIVITY\n\n';
      selectedInsights.value.forEach((insightId, index) => {
        const insight = lead.insights?.elements.find(e => e.insightId === insightId);
        if (!insight) return;

        let activityText = '';
        let type = '';
        const date = insight.createdAt ? getRelativeTime(insight.createdAt) : '';
        const dateStr = date ? ` (${date})` : '';

        if (insight.activityUnion?.postActivity) {
          const post = insight.activityUnion.postActivity;
          type = post.rootActivity ? 'RESHARED POST' : 'POST';
          activityText = post.message?.text || post.rootActivity?.message?.text || '';
        } else if (insight.activityUnion?.commentActivity) {
          type = 'COMMENT';
          activityText = insight.activityUnion.commentActivity.commentary?.text || '';
        }

        if (activityText) {
          insightsText += `[${type}]${dateStr}\n${sanitizeText(activityText, true)}\n`;
          if (index < selectedInsights.value.length - 1) {
            insightsText += `\n==================================================\n\n`;
          }
        }
      });
      sections.push(insightsText.trim());
    }

    const selectedCompaniesList = Object.values(selectedCompanies.value);
    selectedCompaniesList.forEach((company, index) => {
      const cMain = company.main;
      const cExtra = company.extra;
      const isPrimary = cMain?.entityUrn && primaryPositionId.value !== null &&
                        effectivePositions.value.find(p => p.posId === primaryPositionId.value)?.companyUrn === cMain.entityUrn;

      const num = selectedCompaniesList.length > 1 ? `${index + 1}. ` : '';
      let companyInfo = isPrimary ? `### ${num}COMPANY INFO (PRIMARY)\n` : `### ${num}COMPANY INFO\n`;
      companyInfo += `Name: ${cMain?.name}\n`;
      if (companyFields.value.industry && cMain?.industry) companyInfo += `Industry: ${cMain.industry}\n`;
      if (companyFields.value.location && cMain?.location) companyInfo += `Location: ${cMain.location}\n`;
      if (companyFields.value.yearFounded && cMain?.yearFounded) companyInfo += `Founded: ${cMain.yearFounded}\n`;
      if (companyFields.value.type && cMain?.type) companyInfo += `Type: ${cMain.type}\n`;
      if (companyFields.value.specialties && cMain?.specialties?.length) companyInfo += `Specialties: ${cMain.specialties.join(', ')}\n`;
      if (companyFields.value.employeeCount && cExtra?.employeeDisplayCount) companyInfo += `Headcount: ${cExtra.employeeDisplayCount}\n`;
      if (companyFields.value.revenueRange && cMain?.revenueRange) {
        const { estimatedMinRevenue, estimatedMaxRevenue } = cMain.revenueRange;
        const rev = `${estimatedMinRevenue.currencyCode} ${estimatedMinRevenue.amount}${estimatedMinRevenue.unit} - ${estimatedMaxRevenue.amount}${estimatedMaxRevenue.unit}`;
        companyInfo += `Revenue: ${rev}\n`;
      }
      if (companyFields.value.description && cMain?.description) companyInfo += `Description:\n${sanitizeText(cMain.description, true)}\n`;
      sections.push(companyInfo.trim());
    });

    return sections.join('\n\n');
  };

  const generateJsonData = () => {
    const data: any = {};
    const main = lead.main;

    if (main) {
      data.leadInfo = {};
      if (leadFields.value.fullName) data.leadInfo.fullName = main.fullName;
      if (leadFields.value.headline) data.leadInfo.headline = main.headline;
      if (leadFields.value.location) data.leadInfo.location = main.location;
      if (leadFields.value.summary && main.summary) {
        data.leadInfo.summary = sanitizeText(main.summary, true);
      }
      if (leadFields.value.mutualConnections && lead.searchResult) {
        const mutualBadge = lead.searchResult.spotlightBadges?.find(b => b.id === 'SECOND_DEGREE_CONNECTION');
        if (mutualBadge) {
          data.leadInfo.mutualConnections = mutualBadge.displayValue;
        }
      }
      if (leadFields.value.recentActivity && lead.searchResult) {
        const activityBadge = lead.searchResult.spotlightBadges?.find(b => b.id === 'POSTED_ON_LINKEDIN');
        if (activityBadge) {
          data.leadInfo.recentActivitySummary = activityBadge.displayValue;
        }
      }
    }

    if (selectedPositionIds.value.length > 0) {
      data.positions = selectedPositionIds.value.map(posId => {
        const pos = effectivePositions.value.find(p => p.posId === posId);
        const posData: any = {};
        if (pos) {
          const isPrimary = posId === primaryPositionId.value;
          if (isPrimary) posData.primary = true;
          if (leadFields.value.position.title) posData.title = pos.title;
          if (leadFields.value.position.companyName) posData.companyName = pos.companyName;
          if (leadFields.value.position.industry) {
            const company = pos.companyUrn ? selectedCompanies.value[pos.companyUrn] : null;
            const industry = pos.companyUrnResolutionResult?.industry || company?.main?.industry;
            if (industry) {
              posData.industry = industry;
            }
          }
          if (leadFields.value.position.location && pos.location) posData.location = pos.location;
          if (leadFields.value.position.startedOn && pos.startedOn) {
            const date = new Date(pos.startedOn.year, (pos.startedOn.month || 1) - 1);
            posData.started = getRelativeTime(date.getTime());
          }
          if (leadFields.value.position.description && pos.description) {
            posData.description = sanitizeText(pos.description, true);
          }
        }
        return posData;
      });
    }

    if (selectedSkills.value.length > 0) {
      data.skills = selectedSkills.value;
    }

    if (selectedInsights.value.length > 0) {
      data.recentActivity = [];
      selectedInsights.value.forEach((insightId) => {
        const insight = lead.insights?.elements.find(e => e.insightId === insightId);
        if (!insight) return;

        let activityData: any = {};
        const date = insight.createdAt ? getRelativeTime(insight.createdAt) : '';

        if (insight.activityUnion?.postActivity) {
          const post = insight.activityUnion.postActivity;
          activityData.type = post.rootActivity ? 'RESHARED POST' : 'POST';
          activityData.text = sanitizeText(post.message?.text || post.rootActivity?.message?.text || '', true);
        } else if (insight.activityUnion?.commentActivity) {
          activityData.type = 'COMMENT';
          activityData.text = sanitizeText(insight.activityUnion.commentActivity.commentary?.text || '', true);
        }

        if (activityData.text) {
          if (date) activityData.date = date;
          data.recentActivity.push(activityData);
        }
      });
    }

    if (Object.keys(selectedCompanies.value).length > 0) {
      data.companiesInfo = Object.values(selectedCompanies.value).map(company => {
        const cMain = company.main;
        const cExtra = company.extra;
        const companyData: any = {};
        const isPrimary = cMain?.entityUrn && primaryPositionId.value !== null &&
                          effectivePositions.value.find(p => p.posId === primaryPositionId.value)?.companyUrn === cMain.entityUrn;

        if (isPrimary) companyData.primary = true;
        companyData.name = cMain?.name;
        if (companyFields.value.industry && cMain?.industry) companyData.industry = cMain.industry;
        if (companyFields.value.location && cMain?.location) companyData.location = cMain.location;
        if (companyFields.value.yearFounded && cMain?.yearFounded) companyData.yearFounded = cMain.yearFounded;
        if (companyFields.value.type && cMain?.type) companyData.type = cMain.type;
        if (companyFields.value.specialties && cMain?.specialties?.length) companyData.specialties = cMain.specialties;
        if (companyFields.value.employeeCount && cExtra?.employeeDisplayCount) companyData.headcount = cExtra.employeeDisplayCount;
        if (companyFields.value.revenueRange && cMain?.revenueRange) {
          const { estimatedMinRevenue, estimatedMaxRevenue } = cMain.revenueRange;
          companyData.revenue = `${estimatedMinRevenue.currencyCode} ${estimatedMinRevenue.amount}${estimatedMinRevenue.unit} - ${estimatedMaxRevenue.amount}${estimatedMaxRevenue.unit}`;
        }
        if (companyFields.value.description && cMain?.description) {
          companyData.description = sanitizeText(cMain.description, true);
        }
        return companyData;
      });
    }

    return data;
  };

  const generateTitle = () => {
    const main = lead.main;
    const pos = effectivePositions.value.find(p => p.posId === (primaryPositionId.value || selectedPositionIds.value[0]));

    return generateLeadTitle({
      fullName: main?.fullName,
      positionTitle: pos?.title,
      companyName: pos?.companyName,
      targetValue: selectedTarget.value,
      stateValue: selectedState.value,
      customTargets: targets.value as TitleTarget[],
      customStates: states.value as TitleState[],
    });
  };

  const copyToClipboard = async () => {
    let content = viewMode.value === 'json'
      ? JSON.stringify(generateJsonData(), null, 2)
      : generateCopyText();

    if (prefix.value) {
      content = `${prefix.value}\n\n${content}`;
    }

    await navigator.clipboard.writeText(content);

    // Save settings
    const settings: CopyLeadSettings = {
      ...copyLeadSettings.value,
      actions: copyActions.value,
      modalVisibility: modalVisibility.value,
      leadFields: leadFields.value,
      companyFields: companyFields.value,
      titleTargets: targets.value as TitleTarget[],
      titleStates: states.value as TitleState[],
      prefix: prefix.value,
      viewMode: viewMode.value,
      wrapText: wrapText.value,
      insightFilters: insightFilters.value,
    };

    if (copyActions.value.saveTitlePreferences) {
      settings.selectedTarget = selectedTarget.value;
      settings.selectedState = selectedState.value;
    }
    await storageService.setLocal({ copyLeadSettings: settings });

    isCopied.value = true;
    if (copyTimeout.value) clearTimeout(copyTimeout.value);
    copyTimeout.value = setTimeout(() => {
      isCopied.value = false;
    }, 2000);

    if (copyActions.value.generateLeadTitle) {
      await saveLeadTitle();
    }

    if (copyActions.value.openLinkedInProfile) {
      const profileUrl = copyActions.value.openProfileDestination === 'linkedin'
        ? lead.main?.flagshipProfileUrl
        : getSalesNavigatorLeadUrl(lead.entityUrn);
      if (profileUrl) {
        const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
        await browser.tabs.create({
          url: profileUrl,
          active: true,
          index: activeTab ? activeTab.index + 1 : undefined,
          openerTabId: activeTab?.id,
        });
      }
    }
  };

  const saveLeadTitle = async () => {
    const title = generateTitle();
    if (lead.entityUrn) {
      const titles = { ...leadTitles.value };
      titles[lead.entityUrn] = title;
      await storageService.setSession({ [LEAD_TITLES_KEY]: titles });
      leadTitle.value = title;
    }
    return title;
  };

  const copyTitleToClipboard = async () => {
    const title = await saveLeadTitle();
    await navigator.clipboard.writeText(title);

    // Save defaults to local storage
    const settings = await storageService.getLocal('copyLeadSettings');
    const s = (settings.copyLeadSettings || {}) as CopyLeadSettings;
    s.selectedTarget = selectedTarget.value;
    s.selectedState = selectedState.value;
    s.insightFilters = insightFilters.value;
    await storageService.setLocal({ copyLeadSettings: s });

    isTitleCopied.value = true;
    if (titleCopyTimeout.value) clearTimeout(titleCopyTimeout.value);
    titleCopyTimeout.value = setTimeout(() => {
      isTitleCopied.value = false;
    }, 2000);
  };

  const copyLeadTitle = async () => {
    if (leadTitle.value) {
      await navigator.clipboard.writeText(leadTitle.value);
      isTitleCopied.value = true;
      if (titleCopyTimeout.value) clearTimeout(titleCopyTimeout.value);
      titleCopyTimeout.value = setTimeout(() => {
        isTitleCopied.value = false;
      }, 2000);
    } else {
      await copyTitleToClipboard();
    }
  };

  const toggleInsight = (id: string) => {
    const index = selectedInsights.value.indexOf(id);
    if (index === -1) selectedInsights.value.push(id);
    else selectedInsights.value.splice(index, 1);
  };

  const toggleSkill = (name: string) => {
    const index = selectedSkills.value.indexOf(name);
    if (index === -1) selectedSkills.value.push(name);
    else selectedSkills.value.splice(index, 1);
  };

  const togglePosition = (posId: number) => {
    const idx = selectedPositionIds.value.indexOf(posId);
    if (idx !== -1) {
      selectedPositionIds.value.splice(idx, 1);
      if (primaryPositionId.value === posId) {
        primaryPositionId.value = null;
      }
    } else {
      selectedPositionIds.value.push(posId);
    }
  };

  const togglePrimary = (posId: number) => {
    primaryPositionId.value = primaryPositionId.value === posId ? null : posId;
  };

  return {
    currentStep,
    totalSteps,
    currentStepIndex,
    modalVisibility,
    leadFields,
    selectedPositionIds,
    primaryPositionId,
    currentPositions,
    selectedInsights,
    selectedSkills,
    companyFields,
    selectedCompanies,
    isLoadingCompany,
    capturedCompanyUrns,
    isCopied,
    isTitleCopied,
    leadTitle,
    targets,
    states,
    selectedTarget,
    selectedState,
    prefix,
    missingCompanies,
    nextStep,
    prevStep,
    generateCopyText,
    generateJsonData,
    generateTitle,
    copyToClipboard,
    copyTitleToClipboard,
    copyLeadTitle,
    toggleInsight,
    toggleSkill,
    togglePosition,
    togglePrimary,
    insightSelectionOptions,
    insightFilters,
    viewMode,
    viewOptions,
    wrapText,
  };
}
