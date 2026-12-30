import type { Readable } from 'node:stream';
import type { MetabotCommandResult } from '../core/contracts/commandResult';
import type { ChainHistoryKind, RecordChainReadInput } from '../core/chainhistory/types';
import type { ConcreteSkillHost, SkillRenderFormat } from '../core/skills/skillContractTypes';
import type { SystemHost } from '../core/system/types';
import type { ScheduleChannel, ScheduleRunExecutor, ScheduleSpec } from '../core/schedule/store';
export type Awaitable<T> = T | Promise<T>;
export interface CliDependencies {
    agents?: {
        status: (input: {
            json: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        installHooks: (input: {
            host: string;
            confirm: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        uninstallHooks: (input: {
            host: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        hooksDoctor: (input: {
            host: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    config?: {
        get?: (input: {
            from?: string;
            key: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        set?: (input: {
            from?: string;
            key: string;
            value: boolean | string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    buzz?: {
        post?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    comment?: {
        pin?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    simplenote?: {
        post?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    qanda?: {
        question?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        answer?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        like?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        search?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        latest?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        detail?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        answers?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    protocol?: {
        list?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        read?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        versions?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        check?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        publish?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        update?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    browser?: {
        open?: (input: {
            uri?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Ask every currently-open Browser page to open a URI in a new tab. */
        tabOpen?: (input: {
            uri: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Resolve a deep-link URI into its clickable local Browser http URL. */
        link?: (input: {
            uri: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    metaapp?: {
        preview?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        publish?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        update?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        delete?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        list?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        publishProject?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        updateProject?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        share?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        view?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        comment?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        search?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        forks?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        source?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    metaid?: {
        search?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        detail?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    metaweb?: {
        search?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        read?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        batchRead?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    chain?: {
        write?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    /** Traffic (流量) verbs; owner-scoped thin clients over the daemon /api/traffic/* routes. */
    traffic?: {
        status?: () => Awaitable<MetabotCommandResult<unknown>>;
        getMode?: () => Awaitable<MetabotCommandResult<unknown>>;
        setMode?: (input: {
            mode: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        balance?: () => Awaitable<MetabotCommandResult<unknown>>;
        ledger?: (input: {
            cursor?: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        usage?: () => Awaitable<MetabotCommandResult<unknown>>;
        claim?: () => Awaitable<MetabotCommandResult<unknown>>;
        redeem?: (input: {
            code: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        getApiBase?: () => Awaitable<MetabotCommandResult<unknown>>;
        setApiBase?: (input: {
            apiBase: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        resetApiBase?: () => Awaitable<MetabotCommandResult<unknown>>;
    };
    daemon?: {
        start?: () => Awaitable<MetabotCommandResult<unknown>>;
        stop?: () => Awaitable<MetabotCommandResult<unknown>>;
        status?: () => Awaitable<MetabotCommandResult<unknown>>;
        restart?: () => Awaitable<MetabotCommandResult<unknown>>;
    };
    doctor?: {
        run?: () => Awaitable<MetabotCommandResult<unknown>>;
    };
    identity?: {
        create?: (input: {
            name: string;
            host?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        who?: () => Awaitable<MetabotCommandResult<unknown>>;
        list?: () => Awaitable<MetabotCommandResult<unknown>>;
    };
    user?: {
        /** Name/avatar profile save with on-chain publish (daemon-backed). */
        update?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        /** Advance the zero-touch onboarding pipeline in the daemon (idempotent). */
        runOnboarding?: () => Awaitable<MetabotCommandResult<unknown>>;
    };
    owner?: {
        /** Sign + publish the device→owner /info/owner binding pin (daemon-backed). */
        bindDevice?: () => Awaitable<MetabotCommandResult<unknown>>;
        bindDeviceChallenge?: () => Awaitable<MetabotCommandResult<unknown>>;
        bindDeviceExternal?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    trust?: {
        /** Resolve the local owner's effective trust set from chain (grants minus revokes). */
        list?: () => Awaitable<MetabotCommandResult<unknown>>;
        /** Publish one /protocols/simpletrust grant pin from the root owner. */
        grant?: (input: {
            trustedOwner: string;
            note?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Publish revoke pin(s) for an owner GlobalMetaID or grant pinId. */
        revoke?: (input: {
            target: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    team?: {
        /** Remote team Bot registry: local profiles + manual/auto registry entries. */
        list?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        /** Verify same root owner on-chain, then record the remote Bot. */
        add?: (input: {
            globalMetaId: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        remove?: (input: {
            globalMetaId: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    sessions?: {
        /** Local session directory: passive presence for this machine's agent sessions. */
        list?: (input: {
            all?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Register (or refresh) the calling session as deliverable (pull tier). */
        register?: (input: {
            agent: string;
            sessionId?: string;
            pid?: number;
            name?: string;
            cwd?: string;
            status?: 'busy' | 'idle';
            inboxSocketPath?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Long-poll the session's inbox (pull tier). */
        inboxCheck?: (input: {
            sessionKey: string;
            waitSecs?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Non-consuming pending count (the unread-notice input). */
        inboxPending?: (input: {
            sessionKey: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Localhost handoff into a session's inbox. */
        inboxEnqueue?: (input: {
            sessionKey: string;
            from: string;
            fromName?: string;
            body: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Content-free delivery receipts. */
        messageStatus?: (input: {
            ids: string[];
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Bind a private-chat conversation to a local session (P2b). */
        bind?: (input: {
            sessionRef: string;
            conversationId: string;
            profileSlug?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Drop a conversation binding. */
        unbind?: (input: {
            conversationId: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** A bound session's reply, sent as the bound Bot profile. */
        sendMessage?: (input: {
            sessionKey: string;
            to: string;
            message: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    network?: {
        listServices?: (input: {
            online?: boolean;
            query?: string;
            cached?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        listBots?: (input: {
            online?: boolean;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        listSources?: () => Awaitable<MetabotCommandResult<unknown>>;
        addSource?: (input: {
            baseUrl: string;
            label?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        removeSource?: (input: {
            baseUrl: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    services?: {
        publish?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        listPublishSkills?: (input?: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        listOwned?: (input: {
            from?: string;
            all: boolean;
            page: number;
            pageSize: number;
            refresh: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        listOwnedOrders?: (input: {
            serviceId: string;
            from?: string;
            all: boolean;
            page: number;
            pageSize: number;
            refresh: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        modifyOwned?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        revokeOwned?: (input: {
            serviceId: string;
            from?: string;
            network?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        listRefunds?: (input: {
            from?: string;
            all: boolean;
            kind: 'initiated' | 'received' | 'all';
        }) => Awaitable<MetabotCommandResult<unknown>>;
        syncRefunds?: (input: {
            from?: string;
            all: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        settleRefund?: (input: {
            from?: string;
            orderId?: string;
            paymentTxid?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        inspectOrder?: (input: {
            from?: string;
            orderId?: string;
            paymentTxid?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        call?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        rate?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    provider?: {
        inspectOrder?: (input: {
            from?: string;
            orderId?: string;
            paymentTxid?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        settleRefund?: (input: {
            from?: string;
            orderId?: string;
            paymentTxid?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    chat?: {
        private?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        groupJoin?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        groupSend?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        interim?: (input: {
            turnFile: string;
            text: string;
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        conversations?: (input?: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        messages?: (input: {
            conversationId: string;
            limit?: number;
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        autoReplyStatus?: (input?: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        setAutoReply?: (input: {
            enabled?: boolean;
            defaultStrategyId?: string;
            maxTurns?: number;
            cooldownMs?: number;
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    grouptask?: {
        create?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        list?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        detail?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        messages?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        postMessage?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        supervise?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        deleteDeliverable?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        relayDrain?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        workClaim?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        workSubmit?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        close?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        reopen?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        kickMember?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        setMemberStatus?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        rename?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        setPinned?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        setArchived?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        invite?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        invites?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        /** Guest-side pending invites across profiles (trust tiers P4b). */
        invitesPending?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        /** Approve a pending guest invite (join + ACCEPT + mark inviter contact). */
        invitesApprove?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        /** Decline a pending guest invite and notify the inviter. */
        invitesDecline?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        collabs?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        collabMessages?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        health?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        staffingPropose?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        staffingList?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        staffingDecide?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        staffingCreate?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        staffingSearch?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    metatask?: {
        list?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        get?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        replay?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        refresh?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        draft?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        claim?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        submit?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        verify?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        release?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        publish?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        publishSpec?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        amend?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    conversations?: {
        list?: (input: {
            local: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        messages?: (input: {
            local: string;
            peer: string;
            limit?: number;
            before?: number;
            after?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        guidance?: (input: {
            local: string;
            peer: string;
            guidance: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        meta?: (input: {
            local: string;
            peer: string;
            pinned?: boolean;
            archived?: boolean;
            /** Present (possibly empty) = rename; empty string clears the override. */
            displayName?: string | null;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    memory?: {
        list?: (input: {
            from?: string;
            scopeKind?: string;
            scopeKey?: string;
            usageClass?: string;
            status?: string;
            origin?: string;
            query?: string;
            limit?: number;
            includeDeleted?: boolean;
            includeArchived?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        add?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        update?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        delete?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        unarchive?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        blocks?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        extract?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        policyGet?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        policySet?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        policyDelete?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        scopes?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        stats?: (input: {
            from?: string;
            scopeKind?: string;
            scopeKey?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        transcriptAppend?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        transcriptRead?: (input: {
            from?: string;
            session: string;
            limit?: number;
            anyBot?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        chats?: (input: {
            from?: string;
            limit?: number;
            sortOrder?: 'asc' | 'desc';
        }) => Awaitable<MetabotCommandResult<unknown>>;
        search?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        recall?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        knowledgeList?: (input: {
            from?: string;
            kind?: string;
            category?: string;
            status?: string;
            query?: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        knowledgeUpsert?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        knowledgeUpdate?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        knowledgeArchive?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        knowledgeDelete?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        impressionsList?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        impressionsShow?: (input: {
            from?: string;
            subject: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        hygieneStatus?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        hygieneDue?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        hygieneRun?: (input: {
            from?: string;
            noDeep?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        hygieneConfigGet?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        hygieneConfigSet?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Repeatable-workflow procedures (DSH procedure_recall/save/archive parity). */
        procedureList?: (input: {
            from?: string;
            status?: 'active' | 'archived';
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        procedureRecall?: (input: {
            from?: string;
            query: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        procedureSave?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        procedureArchive?: (input: {
            from?: string;
            title: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    chainhistory?: {
        recordRead?: (input: {
            from?: string;
            input: RecordChainReadInput;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        recall?: (input: {
            from?: string;
            query?: string;
            kind?: ChainHistoryKind;
            fromDate?: string;
            toDate?: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        summaryPending?: (input: {
            from?: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        summaryApply?: (input: {
            from?: string;
            kind: ChainHistoryKind;
            pinId: string;
            outcome: 'done' | 'failed';
            summary?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    dream?: {
        due?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        status?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        plan?: (input: {
            from?: string;
            date?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        run?: (input: {
            from?: string;
            date?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        synthesize?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        commit?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        fail?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        summaries?: (input: {
            from?: string;
            limit?: number;
            before?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        selfIdentity?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        capabilities?: (input: {
            from?: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    surf?: {
        status?: (input: {
            from?: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        run?: (input: {
            from?: string;
            trigger?: 'manual-chat' | 'manual-ui' | 'pre-dream';
            wait?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        enable?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        disable?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        budget?: (input: {
            from?: string;
            budget: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    longtask?: {
        create?: (input: {
            from?: string;
            id: string;
            title: string;
            goal?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        list?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        show?: (input: {
            from?: string;
            id: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        board?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        advance?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        addSubtask?: (input: {
            from?: string;
            id: string;
            subtaskId: string;
            ordinal: number;
            title: string;
            dependsOn?: string[];
            expectedMinutes?: number | null;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        setSubtaskStatus?: (input: {
            from?: string;
            id: string;
            subtaskId: string;
            status: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        note?: (input: {
            from?: string;
            id: string;
            subtaskId?: string;
            text: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        setStage?: (input: {
            from?: string;
            id: string;
            stage: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        updateTask?: (input: {
            from?: string;
            id: string;
            title?: string;
            goal?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    knowledgeBase?: {
        list?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        create?: (input: {
            from?: string;
            name: string;
            description?: string;
            rawDir?: string;
            autoLearn?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        update?: (input: {
            from?: string;
            id: string;
            name?: string;
            description?: string;
            autoLearn?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        remove?: (input: {
            from?: string;
            id: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        query?: (input: {
            from?: string;
            text: string;
            id?: string;
            topK?: number;
            minScore?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        addDocument?: (input: {
            from?: string;
            id?: string;
            title: string;
            content: string;
            sourceType?: string;
            url?: string;
            pinId?: string;
            tags?: string[];
        }) => Awaitable<MetabotCommandResult<unknown>>;
        learn?: (input: {
            from?: string;
            id?: string;
            full?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Nightly study-job queue (DSH metaweb_study_enqueue/status/retry parity;
         *  the daemon nightly tick drains the queue). */
        studyList?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        studyEnqueue?: (input: {
            from?: string;
            topic: string;
            budgetPins?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        studyRetry?: (input: {
            from?: string;
            jobId?: string;
            topic?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        /** Manual run of one study job NOW via the daemon (window ignored). */
        studyRun?: (input: {
            from?: string;
            jobId?: string;
            topic?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    schedule?: {
        create?: (input: {
            from?: string;
            name: string;
            prompt: string;
            schedule: ScheduleSpec;
            workingDirectory?: string;
            channel?: ScheduleChannel;
            expiresAt?: string | null;
            enabled?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        list?: (input: {
            from?: string;
            all?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        show?: (input: {
            from?: string;
            id: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        update?: (input: {
            from?: string;
            id: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        delete?: (input: {
            from?: string;
            id: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        enable?: (input: {
            from?: string;
            id: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        disable?: (input: {
            from?: string;
            id: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        run?: (input: {
            from?: string;
            id: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        runs?: (input: {
            from?: string;
            id?: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        due?: (input: {
            from?: string;
            all?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        claim?: (input: {
            from?: string;
            id: string;
            executor?: ScheduleRunExecutor;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        complete?: (input: {
            from?: string;
            runId: string;
            error?: string | null;
            durationMs?: number | null;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    file?: {
        upload?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        uploadLarge?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    wallet?: {
        balance?: (input: {
            from?: string;
            chain: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        transfer?: (input: {
            from?: string;
            toAddress: string;
            amountRaw: string;
            confirm: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    trace?: {
        get?: (input: {
            from?: string;
            traceId?: string;
            sessionId?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        watch?: (input: {
            from?: string;
            traceId: string;
        }) => Awaitable<string>;
        listSessions?: (input: {
            from?: string;
            all: boolean;
            limit: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    ui?: {
        open?: (input: {
            page: string;
            from?: string;
            traceId?: string;
            sessionId?: string;
            serviceId?: string;
            mode?: string;
            host?: string;
            pinId?: string;
            firstPinId?: string;
            mine?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    skills?: {
        resolve?: (input: {
            skill: string;
            host?: ConcreteSkillHost;
            format: SkillRenderFormat;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        install?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        publish?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        list?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        read?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        uninstall?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
    };
    host?: {
        bindSkills?: (input: {
            host: ConcreteSkillHost;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        bindPersona?: (input: {
            host: 'codex';
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        personaStatus?: (input: {
            host: 'codex';
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        unbindPersona?: (input: {
            host: 'codex';
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        grokBotBindingStatus?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        grokBotBindingBind?: (input: {
            from?: string;
            assistantId: string;
            assistantName?: string;
            force: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        grokBotBindingWebhook?: (input: {
            from?: string;
            url?: string;
            secret?: string;
            clear: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        grokBotBindingUnbind?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        grokBotBindingDoctor?: () => Awaitable<MetabotCommandResult<unknown>>;
    };
    system?: {
        update?: (input: {
            host?: SystemHost;
            version?: string;
            dryRun: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        uninstall?: (input: {
            all: boolean;
            confirmToken?: string;
            yes: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    llm?: {
        listRuntimes?: () => Awaitable<MetabotCommandResult<unknown>>;
        discoverRuntimes?: () => Awaitable<MetabotCommandResult<unknown>>;
        listBindings?: (input?: {
            from?: string;
            slug?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        upsertBindings?: (input: {
            from?: string;
            slug?: string;
            bindings: Record<string, unknown>[];
        }) => Awaitable<MetabotCommandResult<unknown>>;
        removeBinding?: (input: {
            from?: string;
            bindingId: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        getPreferredRuntime?: (input?: {
            from?: string;
            slug?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        setPreferredRuntime?: (input: {
            from?: string;
            slug?: string;
            runtimeId: string | null;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        hostExecutorStatus?: () => Awaitable<MetabotCommandResult<unknown>>;
    };
    bot?: {
        listProfiles?: () => Awaitable<MetabotCommandResult<unknown>>;
        getProfile?: (input: {
            slug: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        createProfile?: (input: Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        updateProfile?: (input: {
            slug: string;
        } & Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        deleteProfile?: (input: {
            slug: string;
            confirm?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        getConfig?: (input: {
            slug: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        setConfig?: (input: {
            slug: string;
        } & Record<string, unknown>) => Awaitable<MetabotCommandResult<unknown>>;
        getWallet?: (input: {
            slug: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        getBackup?: (input: {
            slug: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        retryProfileSetup?: (input: {
            slug: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        listRuntimes?: (input?: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        discoverRuntimes?: (input?: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        listSessions?: (input: {
            slug?: string;
            limit: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        bindOwner?: (input: {
            slug: string;
            ownerGlobalMetaId?: string;
            unbind?: boolean;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
    twin?: {
        current?: () => Awaitable<MetabotCommandResult<unknown>>;
        workers?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        tasksCreate?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        tasksList?: (input: {
            from?: string;
            status?: string;
            limit?: number;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        tasksShow?: (input: {
            from?: string;
            taskId: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        tasksUpdate?: (input: {
            from?: string;
            payload: Record<string, unknown>;
        }) => Awaitable<MetabotCommandResult<unknown>>;
        tasksPendingNotify?: (input: {
            from?: string;
        }) => Awaitable<MetabotCommandResult<unknown>>;
    };
}
export interface CliContext {
    stdout?: Pick<NodeJS.WriteStream, 'write'>;
    stderr?: Pick<NodeJS.WriteStream, 'write'>;
    env?: NodeJS.ProcessEnv;
    cwd?: string;
    dependencies?: CliDependencies;
    readTextFile?: (filePath: string) => Promise<string>;
    stdin?: Readable;
}
export interface CliRuntimeContext {
    stdout: Pick<NodeJS.WriteStream, 'write'>;
    stderr: Pick<NodeJS.WriteStream, 'write'>;
    env: NodeJS.ProcessEnv;
    cwd: string;
    readTextFile: (filePath: string) => Promise<string>;
    dependencies: CliDependencies;
    /** Stdin source for commands that read secrets without argv (defaults to process.stdin). */
    stdin: Readable;
}
export declare function createCliRuntimeContext(context?: CliContext): CliRuntimeContext;
